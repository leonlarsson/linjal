import { mixColors, parseColor, toHex } from "#/lib/color";
import { clamp, type IBounds, invert, lerp, multiply, type TMatrix } from "#/lib/math";

import type { IDrawGroup, IDrawItem } from "./displayList";
import { boxPath, filled, type IFinishSheet, laid, sheetCut, unitOf } from "./finishParts";
import type { TPath } from "./path";
import { lightOfPicture } from "./pictureLight";
import type { TFinish } from "./schema";
import { newScreenView, type TScreenLight } from "./screenLight";
import {
	haloShareAt,
	type ICellStroke,
	type IScreenMarks,
	type IStrokeLook,
	type IStrokeStep,
	isDarkGround,
	lightOfStep,
	sizeOfStep,
	strokeMarks,
	strokesOf,
	toneBy,
} from "./screenStrokes";

/**
 * The picture shown on an old tube screen: read as light, one row after the other, and drawn again
 * in the upright strokes Scanlines is drawn in (`doc/screenStrokes.ts`). Nothing of the picture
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
const STEPS = 20;

/** How many steps of light a cell's halo comes in: every one a stroke has, or fewer for each of three. */
const haloStepsFor = (parts: number) => (parts === 1 ? STEPS : 8);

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

/** How much further apart a color's red, green and blue are taken: strokes side by side pale it. */
const VIVID = 1.45;

const lightIn = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;
const vivid = (own: number, light: number) => clamp(light + (own - light) * VIVID, 0, 1);

/** How much of a color each channel shows: red, green and blue apart, or how light it is. */
const channelsOf = ({ tube, strokes }: TScreen): ((r: number, g: number, b: number) => number)[] =>
	strokes.length === 0 && tube === "color"
		? [
				(r, g, b) => vivid(r, lightIn(r, g, b)),
				(r, g, b) => vivid(g, lightIn(r, g, b)),
				(r, g, b) => vivid(b, lightIn(r, g, b)),
			]
		: Array.from({ length: Math.max(strokes.length, 1) }, () => lightIn);

/**
 * The halo of each cell, in the color its strokes' light makes together, as bars in rows: cells
 * next to each other that are as bright share one. A halo for each stroke, added over the rest,
 * looks the same and takes ten times as long to draw. The spots are a bar's left end, its middle
 * across and how long it is.
 */
const halosOf = (
	made: IStrokeStep[],
	{ tube, strokes: own, screenColor }: TScreen,
	{
		strokes,
		look,
		cells,
		rows,
		share,
	}: { strokes: ICellStroke[]; look: IStrokeLook; cells: number; rows: number; share: number },
) => {
	// Strokes that all show how light it is are as bright as each other, so one stands for them.
	const parts =
		own.length === 0 && tube === "color" ? strokes.map((stroke) => [stroke]) : [strokes];
	const steps = haloStepsFor(parts.length);
	const levels = new Uint16Array(cells * rows);
	for (const { spots, stroke, step } of made) {
		if (stroke >= parts.length) {
			continue;
		}
		// Closer together in the dark, or a dim color would turn into another.
		const level = Math.round(Math.sqrt(lightOfStep(step, look.steps)) * steps);
		const { x, drop } = strokes[stroke];
		for (let i = 0; i < spots.length; i += 2) {
			const cell = clamp(Math.round(spots[i] / look.cell - x), 0, cells - 1);
			const lower = cell % 2 === 1 ? look.stagger : 0;
			const row = clamp(Math.round(spots[i + 1] - 0.5 - drop - lower), 0, rows - 1);
			levels[row * cells + cell] += level * (steps + 1) ** stroke;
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
	return [...lots.keys()]
		.sort((a, b) => a - b)
		.map((level) => {
			// How much light is left of white once each has added its own, or taken some away.
			const left = { r: 1, g: 1, b: 1 };
			parts.forEach((part, index) => {
				const lit = ((Math.floor(level / (steps + 1) ** index) % (steps + 1)) / steps) ** 2;
				for (const { color, strength } of part) {
					const amount = clamp(share * (isDark ? 1 : 0.6) * lit * strength, 0, 1);
					const { r, g, b } = parseColor(mixColors(isDark ? "#000000" : "#ffffff", color, amount));
					left.r *= isDark ? 1 - r / 255 : r / 255;
					left.g *= isDark ? 1 - g / 255 : g / 255;
					left.b *= isDark ? 1 - b / 255 : b / 255;
				}
			});
			const shown = (value: number) => (isDark ? 1 - value : value) * 255;
			const color = toHex({ r: shown(left.r), g: shown(left.g), b: shown(left.b), a: 1 });
			return { color, bars: lots.get(level) ?? [] };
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
	const channels = channelsOf(finish);
	const light: TScreenLight = channels.map(() => new Float32Array(pixels * rows));
	for (let at = 0; at < pixels * rows; at++) {
		const from = (Math.floor(at / pixels) * places * pixels + (at % pixels)) * 4;
		const shown = colorOfRow(seen, from, pixels * 4, places);
		for (let i = 0; i < channels.length; i++) {
			light[i][at] = channels[i](shown[0], shown[1], shown[2]);
		}
	}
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
	const made = strokesOf(view, light, strokes, look);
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
		heat: 0.5,
		fade: 0.7,
		halo: null,
		isMixed: false,
		unit,
	}).filter(({ spots }) => spots.length > 0);
	const share = finish.halo * haloShareAt(row / unit);
	// A little over their edges, so no hairline shows between one and the next.
	const over = 0.04 * row;
	const halos =
		share > 0
			? halosOf(made, finish, { strokes, look, cells, rows, share }).map(({ color, bars }) => {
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
				})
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
