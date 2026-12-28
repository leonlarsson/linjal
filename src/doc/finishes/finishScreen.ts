import { mixColors, toHex } from "#/lib/color";
import { clamp, type IBounds, invert, lerp, multiply, type TMatrix } from "#/lib/math";

import { type IDrawGroup, type IDrawItem } from "../display/drawList";
import type { TPath } from "../geometry/path";

import { boxPath, filled, type IFinishSheet, laid, sheetCut, unitOf } from "./finishParts";
import { type TFinish } from "./finishSchema";
import { lightOfPicture } from "./pictureLight";
import { haloOver, type IScreenCell, rgbOf, screenColorsOf } from "./screenColors";
import { newScreenView, type TScreenLight } from "./screenLight";
import {
	haloShareAt,
	type ICellStroke,
	type IScreenMarks,
	type IStrokeLook,
	type IStrokeStep,
	isDarkGround,
	layerCountOf,
	lightOfStep,
	sizeOfStep,
	strokeMarks,
	strokesOf,
	toneBy,
} from "./screenStrokes";

/**
 * The picture shown on an old tube screen: read as light, one row after the other, and drawn again
 * in the upright strokes Scanlines is drawn in (`doc/finishes/screenStrokes.ts`). Nothing of the picture
 * itself is left under them.
 */

type TScreen = Extract<TFinish, { kind: "screen" }>;

/** The most strokes there are, lit or not: rows are no finer than that has room for. */
const MOST_STROKES = 130_000;
/** How many places the picture is read at for each row, down and as far across: fewer in fine rows. */
const placesIn = (rows: number) => clamp(Math.round(240 / rows), 3, 4);
/**
 * How much a row shows what stands out in it, and not only what it is all together: a line that's a
 * quarter of a row high shows at nearly half its strength.
 */
const FINE_SEEN = 0.9;
/** How many steps of brightness its strokes come in. */
const STEPS = 32;

/** The colors a color screen's strokes are, a cell after the other. */
const TUBE = ["#ff1a0e", "#20f252", "#2030ff"];

/** The strokes of a cell: those someone gave it, or its tube's own. */
const cellOf = ({ tube, tubeColor, strokes, fringeDrop }: TScreen): ICellStroke[] => {
	if (strokes.length > 0) {
		return strokes.map((stroke, channel) => ({ ...stroke, channel }));
	}

	return tube === "mono"
		? [{ channel: 0, color: tubeColor, x: 0.5, width: 0.8, drop: 0, strength: 1 }]
		: TUBE.map((color, i) => ({
				channel: i,
				color,
				x: (i + 0.5) / 3,
				width: 0.33,
				drop: i * fringeDrop,
				strength: 1,
			}));
};

/** How pale the middle of the brightest strokes gets, and how dark their ends. */
const HEAT = 0.5;
const FADE = 0.7;

const lightIn = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;

/**
 * How bright each stroke is for a color of the picture. Those of a color tube, and any others that
 * can, make that color between them, brighter or darker as the screen is set but of the same hue;
 * those that can't all show how light it is.
 */
const lightsFor = (cell: IScreenCell, { tube, screenGlow }: TScreen) => {
	const { look, strokes } = cell;
	const colors = tube === "color" ? screenColorsOf(cell) : null;

	if (!colors) {
		return null;
	}

	const least = screenGlow * 0.5;
	// White is less light than the picture's, so its colors are as much further from gray.
	const vivid = Math.min(1 / colors.white, 1.25);
	// Much of a picture is one color after the same one.
	let last = [-1, -1, -1];
	let lights: number[] = [];

	return {
		// Their light is as it's to be drawn, so nothing more is done to it.
		look: { ...look, glow: 0, toneOf: (light: number) => light },
		strokes: strokes.map((stroke) => ({ ...stroke, strength: 1 })),
		lightsOf: (shown: number[]) => {
			const [r, g, b] = shown;

			if (r === last[0] && g === last[1] && b === last[2]) {
				return lights;
			}

			last = shown;
			const own = lightIn(r, g, b);
			const light = least + (1 - least) * own;
			const apart = (1 - least) * vivid;
			const red = Math.max(light + (r - own) * apart, 0);
			const green = Math.max(light + (g - own) * apart, 0);
			const blue = Math.max(light + (b - own) * apart, 0);
			const times = Math.min(
				look.toneOf(light) / Math.max(light, 1e-4),
				1 / Math.max(red, green, blue, 1e-4),
			);
			lights = colors.lightsOf(red * times, green * times, blue * times);

			return lights;
		},
	};
};

/**
 * The halo of each cell, in the color its strokes' light makes together, as bars in rows: cells
 * next to each other that are as bright share one. A halo for each stroke, added over the rest,
 * looks the same and takes ten times as long to draw. The spots are a bar's left end, its middle
 * across and how long it is.
 */
const halosOf = (
	made: IStrokeStep[],
	{ screenColor }: TScreen,
	{
		strokes,
		look,
		cells,
		rows,
		share,
		isAlike,
	}: {
		strokes: ICellStroke[];
		look: IStrokeLook;
		cells: number;
		rows: number;
		share: number;
		/** Whether its strokes are all as bright as each other, so one stands for them. */
		isAlike: boolean;
	},
) => {
	const parts = isAlike ? 1 : strokes.length;
	const steps = look.steps + 1;
	const levels = new Uint32Array(cells * rows);

	for (const { spots, stroke, step } of made) {
		if (stroke >= parts) {
			continue;
		}

		const { x, drop } = strokes[stroke];

		for (let i = 0; i < spots.length; i += 2) {
			const cell = clamp(Math.round(spots[i] / look.cell - x), 0, cells - 1);
			const lower = cell % 2 === 1 ? look.stagger : 0;
			const row = clamp(Math.round(spots[i + 1] - 0.5 - drop - lower), 0, rows - 1);
			levels[row * cells + cell] += (step + 1) * steps ** stroke;
		}
	}

	const drop = strokes.reduce((sum, stroke) => sum + stroke.drop, 0) / strokes.length;
	const lots = new Map<number, number[]>();
	const joins = look.stagger < 0.001;

	for (let at = 0; at < levels.length; at++) {
		const level = levels[at];

		if (level === 0) {
			continue;
		}

		const [row, cell] = [Math.floor(at / cells), at % cells];
		let count = 1;

		while (joins && cell + count < cells && levels[at + count] === level) {
			count++;
		}

		const lower = cell % 2 === 1 ? look.stagger : 0;
		const bars = lots.get(level) ?? [];
		bars.push(cell * look.cell, row + 0.5 + drop + lower, count * look.cell);
		lots.set(level, bars);
		at += count - 1;
	}

	const isDark = isDarkGround(screenColor);
	const colors = strokes.map(({ color, strength }) => ({ rgb: rgbOf(color), strength }));
	const lightAt = (level: number) => (level === 0 ? 0 : lightOfStep(level - 1, look.steps));
	/** Where every stroke is as bright as the rest: as bright a halo as the eye finds that light. */
	const alikeAt = (light: number) => {
		const lit = strokes.map(({ color, strength }) => {
			const amount = clamp(share * (isDark ? 1 : 0.6) * light * strength, 0, 1);

			return rgbOf(mixColors(isDark ? "#000000" : "#ffffff", color, amount));
		});

		return [0, 1, 2].map((k) =>
			isDark
				? 1 - lit.reduce((left, rgb) => left * (1 - rgb[k]), 1)
				: lit.reduce((left, rgb) => left * rgb[k], 1),
		);
	};

	return [...lots.keys()]
		.sort((a, b) => a - b)
		.map((level) => {
			const [r, g, b] = isAlike
				? alikeAt(lightAt(level))
				: haloOver(
						colors,
						strokes.map((_, i) => lightAt(Math.floor(level / steps ** i) % steps)),
						share,
						isDark,
					);

			return {
				color: toHex({ r: r * 255, g: g * 255, b: b * 255, a: 1 }),
				bars: lots.get(level) ?? [],
			};
		});
};

const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** The color a row has at one of its places, from those under each other in it, `step` apart. */
const colorOfRow = (seen: ArrayLike<number>, from: number, step: number, places: number) => {
	const mean = [0, 0, 0];

	for (let place = 0; place < places; place++) {
		for (let k = 0; k < 3; k++) {
			mean[k] += seen[from + place * step + k] / places;
		}
	}

	let far = 0;
	let odd = from;

	for (let place = 0; place < places; place++) {
		const i = from + place * step;
		const away = lightIn(
			(seen[i] - mean[0]) ** 2,
			(seen[i + 1] - mean[1]) ** 2,
			(seen[i + 2] - mean[2]) ** 2,
		);

		if (away > far + 1e-9) {
			[far, odd] = [away, i];
		}
	}

	if (far < 1e-6) {
		return mean;
	}

	// A hairline is a small part of a row and would be gone from its average, so what's unlike the
	// rest counts for more; but where half is one color and half another, neither stands out. All
	// three colors are taken from the same place, or gray would come out in colors.
	const ways = [0, 1, 2].map((k) => seen[odd + k] - mean[k]);
	let least = 0;

	for (let place = 0; place < places; place++) {
		const i = from + place * step;
		const along = lightIn(
			(seen[i] - mean[0]) * ways[0],
			(seen[i + 1] - mean[1]) * ways[1],
			(seen[i + 2] - mean[2]) * ways[2],
		);
		least = Math.min(least, along);
	}

	const stands = Math.max((far + least) / (far - least), 0);
	const share = Math.min(FINE_SEEN * stands, 1);

	return mean.map((value, k) => value + ways[k] * share);
};

/** How high a row is for no more strokes than there may be, in a box of this size. */
const finestRow = (wide: number, tall: number, cellWidth: number, strokes: number) => {
	// (wide / (row * cell) + 2) * (tall / row + 4) cells: what's past the edges is in it.
	const most = MOST_STROKES / strokes - 8;
	const [a, b] = [wide / cellWidth, tall];
	const half = 4 * a + 2 * b;

	return (half + Math.sqrt(half * half + 4 * most * a * b)) / (2 * most);
};

/** The finest rows a screen can have on a picture of this size, as its `size` says them. */
export const finestScreenSize = (
	finish: TScreen,
	{ width, height }: { width: number; height: number },
) =>
	Math.ceil(
		finestRow(width, height, finish.cellWidth, cellOf(finish).length) /
			unitOf({ minX: 0, minY: 0, maxX: width, maxY: height }) -
			1e-6,
	);

/**
 * Carries the color along a picture's edges on past them, so a row or a cell that an edge cuts
 * through is as bright as the part of it that shows, and not mixed with the nothing outside.
 */
const carriedOut = (
	seen: Uint8Array | Uint8ClampedArray | Float32Array,
	{ width, height, inside }: { width: number; height: number; inside: IBounds },
) => {
	const firstX = clamp(Math.ceil(inside.minX - 1e-6), 0, width - 1);
	const lastX = clamp(Math.floor(inside.maxX + 1e-6) - 1, firstX, width - 1);
	const firstY = clamp(Math.ceil(inside.minY - 1e-6), 0, height - 1);
	const lastY = clamp(Math.floor(inside.maxY + 1e-6) - 1, firstY, height - 1);

	for (let y = firstY; y <= lastY; y++) {
		const from = y * width;

		for (let x = 0; x < firstX; x++) {
			seen.copyWithin((from + x) * 4, (from + firstX) * 4, (from + firstX + 1) * 4);
		}

		for (let x = lastX + 1; x < width; x++) {
			seen.copyWithin((from + x) * 4, (from + lastX) * 4, (from + lastX + 1) * 4);
		}
	}

	for (let y = 0; y < height; y++) {
		const nearest = clamp(y, firstY, lastY);

		if (nearest !== y) {
			seen.copyWithin(y * width * 4, nearest * width * 4, (nearest + 1) * width * 4);
		}
	}
};

export const screened = (
	groups: IDrawGroup[],
	finish: TScreen,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const { box, unit } = sheet;
	const [wide, tall] = [Math.max(box.maxX - box.minX, 1), Math.max(box.maxY - box.minY, 1)];
	const strokes = cellOf(finish);
	const { cellWidth, stagger, swell } = finish;
	const row = Math.max(finish.size * unit, finestRow(wide, tall, cellWidth, strokes.length));
	const cell = row * cellWidth;
	// From the middle, a row and a cell past every edge.
	const rows = Math.ceil(tall / row / 2) * 2 + 2;
	const cells = Math.ceil(wide / cell / 2) * 2 + 2;
	const [x, y] = [(box.minX + box.maxX - cells * cell) / 2, (box.minY + box.maxY - rows * row) / 2];
	const width = cells * cellWidth;
	const places = placesIn(rows);
	const pixels = Math.max(Math.round(width * places), 1);
	const frame: IBounds = { minX: 0, minY: 0, maxX: width, maxY: rows };
	const view = newScreenView({ rows, width, pixels, pixel: width / pixels, isFine: true, frame });
	const across = pixels / (cells * cell);
	const down = places / row;
	const toPlaces: TMatrix = [across, 0, 0, down, -x * across, -y * down];
	const seen = lightOfPicture(groups, {
		width: pixels,
		height: rows * places,
		matrix: multiply(toPlaces, invert(sheet.matrix)),
		ground: sheet.ground ?? finish.screenColor,
	});
	carriedOut(seen, {
		width: pixels,
		height: rows * places,
		inside: {
			minX: (box.minX - x) * across,
			minY: (box.minY - y) * down,
			maxX: (box.maxX - x) * across,
			maxY: (box.maxY - y) * down,
		},
	});
	const look: IStrokeLook = {
		cell: cellWidth,
		stagger: stagger / 2,
		longest: 1.04,
		shortest: 1.04 * lerp(1, 0.3, swell),
		thinnest: lerp(1, 0.3, swell),
		softness: 1,
		steps: STEPS,
		glow: finish.screenGlow * 0.5,
		toneOf: toneBy(finish),
	};
	const share = finish.halo * haloShareAt(row / unit);
	const colors = lightsFor(
		{
			strokes,
			look,
			ground: finish.screenColor,
			count: layerCountOf(strokes, cellWidth, row, unit),
			heat: HEAT,
			fade: FADE,
			halo: share,
		},
		finish,
	);
	const light: TScreenLight = strokes.map(() => new Float32Array(pixels * rows));

	for (let at = 0; at < pixels * rows; at++) {
		const from = (Math.floor(at / pixels) * places * pixels + (at % pixels)) * 4;
		const shown = colorOfRow(seen, from, pixels * 4, places);
		const lights = colors?.lightsOf(shown);
		const plain = lights ? 0 : lightIn(shown[0], shown[1], shown[2]);

		for (let i = 0; i < strokes.length; i++) {
			light[i][at] = lights ? lights[i] : plain;
		}
	}

	const made = strokesOf(view, light, colors?.strokes ?? strokes, colors?.look ?? look);
	/** Where marks are on the page, without those wholly past its edges. */
	const placedOf = (spots: number[], reachX: number, reachY: number) => {
		const kept: number[] = [];

		for (let i = 0; i < spots.length; i += 2) {
			const [px, py] = [x + spots[i] * row, y + spots[i + 1] * row];

			if (
				px > box.minX - reachX &&
				px < box.maxX + reachX &&
				py > box.minY - reachY &&
				py < box.maxY + reachY
			) {
				kept.push(thousandths(px), thousandths(py));
			}
		}

		return kept;
	};
	const placed = made.map(({ spots, stroke, step }) => {
		const { width: broad, length } = sizeOfStep(look, strokes[stroke], step);

		return placedOf(spots, broad * row, length * row);
	});
	const marks = strokeMarks(made, placed, {
		strokes,
		look,
		row,
		ground: finish.screenColor,
		heat: HEAT,
		fade: FADE,
		halo: null,
		isMixed: false,
		unit,
	}).filter(({ spots }) => spots.length > 0);
	// A little over their edges, so no hairline shows between one and the next.
	const over = 0.04 * row;
	const halos =
		share > 0
			? halosOf(made, finish, { strokes, look, cells, rows, share, isAlike: !colors }).map(
					({ color, bars }) => {
						const path: TPath = [];

						for (let i = 0; i < bars.length; i += 3) {
							const left = Math.max(x + bars[i] * row - over, box.minX);
							const right = Math.min(x + (bars[i] + bars[i + 2]) * row + over, box.maxX);
							const top = Math.max(y + (bars[i + 1] - 0.5) * row - over, box.minY);
							const bottom = Math.min(y + (bars[i + 1] + 0.5) * row + over, box.maxY);

							if (left < right && top < bottom) {
								path.push(
									...boxPath({
										minX: thousandths(left),
										minY: thousandths(top),
										maxX: thousandths(right),
										maxY: thousandths(bottom),
									}),
								);
							}
						}

						// Nonzero: where two bars overlap is lit as well.
						return filled(path, color, true);
					},
				)
			: [];
	const itemOf = (mark: Pick<IScreenMarks, "color" | "width" | "length" | "spots">): IDrawItem =>
		filled([["D", "pill", mark.width, Float64Array.from(mark.spots), mark.length]], mark.color);
	const cut = sheetCut(sheet);
	const cutOff = (group: IDrawGroup): IDrawGroup => ({
		...group,
		clips: [...(group.clips ?? []), ...cut],
	});

	return [
		laid(sheet, `${finish.id}-screen`, [filled(boxPath(box), finish.screenColor)]),
		cutOff(laid(sheet, `${finish.id}-strokes`, marks.map(itemOf))),
		cutOff(
			laid(
				sheet,
				`${finish.id}-halo`,
				halos.filter(({ path }) => path.length > 0),
				{
					blend: isDarkGround(finish.screenColor) ? "screen" : "multiply",
				},
			),
		),
	];
};
