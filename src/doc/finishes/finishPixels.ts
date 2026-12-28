import { labOf, parseColor, type TLab, toHex, withAlpha } from "#/lib/color";
import { clamp, IDENTITY, invert, lerp, multiply, type TMatrix } from "#/lib/math";

import { type IDrawGroup, type IDrawItem } from "../display/drawList";
import type { TPath } from "../geometry/path";
import type { IPixelPicture } from "../pixels/draw";
import { ditherAt, hashAt, modulo } from "../pixels/field";
import { countColors, mainColors } from "../pixels/fromPicture";
import type { TColor } from "../pixels/ramps";
import { colorsOf, newPixels } from "../pixels/schema";

import { boxPath, filled, type IFinishSheet, laid, sheetCut, unitOf } from "./finishParts";
import { type TFinish } from "./finishSchema";
import { lightOfPicture } from "./pictureLight";

/**
 * The picture in large pixels and few colors: each pixel is the color most of its place has, never a
 * mix, and a color that lies between two of the palette is made of dots of both. It's what Turn into
 * pixels does in the editor (`render/pictures/turnIntoPixels.ts`), but without a canvas, and over a picture
 * that can still change and move. Plain squares are put down as one small picture
 * (`IPixelsPaint`), so however many there are, a frame is one thing to draw.
 */

type TPixelsFinish = Extract<TFinish, { kind: "pixels" }>;

/** How many places of the picture are read for each pixel, across and down. */
const LOOKS = 2;
/** The most pixels there are: they're no finer than that has room for. */
const MOST_PIXELS = 90_000;
/** How many places across and down the colors are picked from. */
const MOST_PLACES = 24_000;
/** A color this near one of the palette's is that one, with no dots of another in it. */
const IS_THAT = 0.012;
/** How far apart two colors may be for dots of both to read as the one between them. */
const FURTHEST_MIX = 0.42;

/** How far apart two places are, of 255, for an edge to run between them. */
const AN_EDGE = 14;
/** How far apart, in lightness and hue, the colors left lie where the dots are boldest. */
const BOLDEST = 0.2;
/** How much more hues count there than light: shades can be made of dots, a hue that's gone can't. */
const HUES_COUNT = 2;
/** Fewer dots than this among another color look like dirt on it. */
const FEWEST_DOTS = 0.07;

/** A color of a picture, 0 to 255 each, and how many of its places have it. */
export interface IShade {
	color: TColor;
	count: number;
}

const sizeOf = ({ box }: Pick<IFinishSheet, "box">) => ({
	width: Math.max(box.maxX - box.minX, 1),
	height: Math.max(box.maxY - box.minY, 1),
});

const readAt = (
	groups: IDrawGroup[],
	sheet: IFinishSheet,
	width: number,
	height: number,
	toPlaces: TMatrix,
) =>
	lightOfPicture(groups, {
		width,
		height,
		matrix: multiply(toPlaces, invert(sheet.matrix)),
		ground: sheet.ground ?? sheet.colors[0] ?? "#000000",
	});

/** What the places of a picture look like: what its colors are picked from, so once for a whole loop. */
export const shadesIn = (groups: IDrawGroup[], sheet: IFinishSheet): IShade[] => {
	const { width, height } = sizeOf(sheet);
	const by = Math.sqrt(MOST_PLACES / (width * height));
	const [across, down] = [
		Math.max(Math.round(width * by), 1),
		Math.max(Math.round(height * by), 1),
	];
	const [byX, byY] = [across / width, down / height];
	const seen = readAt(groups, sheet, across, down, [
		byX,
		0,
		0,
		byY,
		-sheet.box.minX * byX,
		-sheet.box.minY * byY,
	]);
	const data = new Uint8ClampedArray(seen.length);

	for (let i = 0; i < seen.length; i++) {
		data[i] = seen[i] * 255;
	}

	// A place an edge runs through has a mix of what's at either side, which is no color of the picture's.
	const inside = data.slice();
	let kept = 0;
	const isApart = (one: number, other: number) =>
		[0, 1, 2].some((k) => Math.abs(data[one + k] - data[other + k]) > AN_EDGE);

	for (let i = 0; i < data.length; i += 4) {
		const [x, y] = [(i / 4) % across, Math.floor(i / 4 / across)];
		const isOnEdge =
			(x > 0 && x < across - 1 && isApart(i, i - 4) && isApart(i, i + 4)) ||
			(y > 0 && y < down - 1 && isApart(i, i - across * 4) && isApart(i, i + across * 4));

		if (isOnEdge) {
			inside[i + 3] = 0;
		} else {
			kept += 1;
		}
	}

	// One that's fine lines all over is nothing but edges, and those are its colors then.
	return countColors([kept * 8 > across * down ? inside : data]);
};

/** The smallest pixels a picture of this size can be made of, as the finish's `size` says them. */
export const finestPixelSize = (
	{ stretch }: TPixelsFinish,
	{ width, height }: { width: number; height: number },
) => {
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };

	return Math.ceil(Math.sqrt((width * height) / (MOST_PIXELS * stretch)) / unitOf(box) - 1e-6);
};

/**
 * How a sheet is parted into pixels. They're a whole number of px where they're large enough, so every
 * one is as large as the next, and those along the edges are cut alike at either side.
 */
export const pixelGrid = (finish: TPixelsFinish, sheet: IFinishSheet) => {
	const { width, height } = sizeOf(sheet);
	const { stretch } = finish;
	const wanted = Math.max(
		finish.size * sheet.unit,
		Math.sqrt((width * height) / (MOST_PIXELS * stretch)),
	);
	const whole = (size: number) => (size >= 3 ? Math.round(size) : size);
	const [cellWide, cellTall] = [whole(wanted * stretch), whole(wanted)];
	const columns = Math.max(Math.ceil(width / cellWide - 1e-6), 1) + (finish.isStaggered ? 1 : 0);
	const rows = Math.max(Math.ceil(height / cellTall - 1e-6), 1);

	return {
		columns,
		rows,
		cellWide,
		cellTall,
		left: (sheet.box.minX + sheet.box.maxX - columns * cellWide) / 2,
		top: (sheet.box.minY + sheet.box.maxY - rows * cellTall) / 2,
	};
};
type TPixelGrid = ReturnType<typeof pixelGrid>;

/** The color of every place its pixels are made of: most of the work, and the same whatever they're drawn in. */
export const readForPixels = (
	groups: IDrawGroup[],
	{ columns, rows, cellWide, cellTall, left, top }: TPixelGrid,
	sheet: IFinishSheet,
) => {
	const [byX, byY] = [LOOKS / cellWide, LOOKS / cellTall];

	return readAt(groups, sheet, columns * LOOKS, rows * LOOKS, [
		byX,
		0,
		0,
		byY,
		-left * byX,
		-top * byY,
	]);
};

const colorOf = (color: string): TColor => {
	const { r, g, b } = parseColor(color);

	return [r, g, b];
};
const hexOf = ([r, g, b]: TColor) => toHex({ r, g, b, a: 1 });

/** A color as bright, as far from middle gray and as vivid as the finish has it. */
const toned = (color: TColor, { brightness, contrast, saturation }: TPixelsFinish): TColor => {
	if (brightness === 0 && contrast === 1 && saturation === 1) {
		return color;
	}

	const gray = 0.3 * color[0] + 0.59 * color[1] + 0.11 * color[2];

	return color.map((value) =>
		Math.round(
			clamp(
				(gray + (value - gray) * saturation - 127.5) * contrast + 127.5 + brightness * 160,
				0,
				255,
			),
		),
	) as unknown as TColor;
};

/** What the picture is printed in, where one ink has done that: its paper, the ink, and coats between. */
const coatsOf = ({ paper, ink }: IPrintedIn, count: number) => {
	const [from, to] = [colorOf(paper), colorOf(ink)];

	return Array.from(
		{ length: count },
		(_, i) => from.map((value, k) => Math.round(lerp(value, to[k], i / (count - 1)))) as unknown,
	) as TColor[];
};

export interface IPrintedIn {
	paper: string;
	ink: string;
}

/** The colors the pixels can be. */
const paletteOf = (
	finish: TPixelsFinish,
	sheet: IFinishSheet,
	shadesNow: () => IShade[],
	printedIn: IPrintedIn | null,
): TColor[] => {
	const { palette } = finish;
	const colorCount = Math.round(finish.colorCount);
	const alone = (colors: TColor[]) => [...new Map(colors.map((one) => [one.join(), one])).values()];

	if (palette === "set") {
		return alone(
			(printedIn ? [printedIn.paper, printedIn.ink] : sheet.colors).map((color) =>
				toned(colorOf(color), finish),
			),
		);
	}

	if (palette !== "own") {
		return alone(colorsOf({ ...newPixels(1, 1), paletteId: palette }).flat());
	}

	if (printedIn) {
		return alone(coatsOf(printedIn, colorCount).map((color) => toned(color, finish)));
	}

	const shades = (sheet.atRest?.shades ?? shadesNow()).map(({ color, count }) => ({
		color: toned(color, finish),
		count,
	}));

	return alone(mainColors(shades, colorCount));
};

const gapOf = (one: TLab, other: TLab) =>
	Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);

/**
 * For any color, the one of the palette that's nearest, and the other it would be mixed from with how
 * much of that there'd be, from 0 to 0.5. Remembered, since a picture asks for the same over and over.
 */
const mixerOf = (palette: TColor[], furthest: number) => {
	const labs = palette.map((color) => labOf(hexOf(color)));
	const known = new Int32Array(1 << 18).fill(-1);
	const find = (lab: TLab) => {
		let near = 0;
		let least = Number.POSITIVE_INFINITY;

		for (let i = 0; i < labs.length; i++) {
			const gap = gapOf(lab, labs[i]);

			if (gap < least) {
				[near, least] = [i, gap];
			}
		}

		let [other, share, best] = [near, 0, least];

		if (least > IS_THAT) {
			const from = labs[near];

			for (let i = 0; i < labs.length; i++) {
				const way = [0, 1, 2].map((k) => labs[i][k] - from[k]);
				const long = Math.hypot(...way);

				if (i === near || long > furthest) {
					continue;
				}

				const along = clamp(
					way.reduce((sum, one, k) => sum + one * (lab[k] - from[k]), 0) / long ** 2,
					0,
					0.5,
				);
				const off = Math.hypot(...way.map((one, k) => from[k] + one * along - lab[k]));
				// Two colors far apart make coarse dots, and two hues loud ones, so near ones are taken
				// where they do as well.
				const loud = long * 0.08 + Math.hypot(way[1], way[2]) * 0.12;

				if (off + loud < best) {
					[other, share, best] = [i, along, off + loud];
				}
			}
		}

		return near | (other << 10) | (Math.round(share * 1000) << 20);
	};

	return (r: number, g: number, b: number) => {
		const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);

		if (known[key] < 0) {
			known[key] = find(labOf(hexOf([r, g, b])));
		}

		return known[key];
	};
};

/** The last palettes drawn in: the frames of a loop share one, and so does a slider that leaves it alone. */
const mixers = new Map<string, ReturnType<typeof mixerOf>>();
const mixerFor = (palette: TColor[], furthest: number) => {
	const key = `${furthest} ${palette.join(";")}`;
	const mixer = mixers.get(key) ?? mixerOf(palette, furthest);
	mixers.delete(key);
	mixers.set(key, mixer);

	if (mixers.size > 4) {
		mixers.delete([...mixers.keys()][0]);
	}

	return mixer;
};

/** How far into the slider's second half the dots are, where they stand out more and more. */
const boldnessOf = ({ dither }: TPixelsFinish) => Math.max(dither - 0.5, 0) * 2;

/**
 * The colors that are left to draw with where the dots are bold: ones well apart, from the darkest on,
 * each as far from those before as can be. What lies between them is made of dots then.
 */
const wellApart = (palette: TColor[], boldness: number): TColor[] => {
	if (boldness === 0 || palette.length < 3) {
		return palette;
	}

	const labs = palette.map((color): TLab => {
		const [light, a, b] = labOf(hexOf(color));

		return [light, a * HUES_COUNT, b * HUES_COUNT];
	});
	const darkest = labs.reduce((least, lab, i) => (lab[0] < labs[least][0] ? i : least), 0);
	const gaps = labs.map((lab) => gapOf(lab, labs[darkest]));
	const kept = [darkest];

	while (kept.length < palette.length) {
		const next = gaps.reduce((most, gap, i) => (gap > gaps[most] ? i : most), 0);

		if (gaps[next] < boldness * BOLDEST && kept.length > 1) {
			break;
		}

		kept.push(next);
		labs.forEach((lab, i) => {
			gaps[i] = Math.min(gaps[i], gapOf(lab, labs[next]));
		});
	}

	return kept.sort((one, other) => one - other).map((i) => palette[i]);
};

/** How far a color has to be towards another before a pixel here is that one, from 0 to 1. */
const THRESHOLDS: Record<TPixelsFinish["ditherStyle"], (x: number, y: number) => number> = {
	checks: ditherAt,
	rows: (_, y) => ([0, 2, 1, 3][y & 3] + 0.5) / 4,
	slants: (x, y) => ([0, 2, 1, 3][(x + y) & 3] + 0.5) / 4,
	specks: (x, y) => hashAt(x, y, 7),
};

/** The first and last place that lie whole between two ends, each so long. */
const placesInside = (from: number, to: number, long: number) => {
	const first = Math.max(Math.ceil(from / long - 1e-6), 0);

	return [first, Math.max(Math.floor(to / long + 1e-6) - 1, first)];
};

/** Which color of the palette every pixel is. */
const colorsIn = (
	seen: Float32Array,
	{ columns, rows, cellWide, cellTall, left, top }: TPixelGrid,
	finish: TPixelsFinish,
	palette: TColor[],
	{ minX, minY, maxX, maxY }: IFinishSheet["box"],
): Uint16Array => {
	// Pixels the picture's edge cuts through go by what's inside it: there may be nothing outside.
	const [wide, tall] = [cellWide / LOOKS, cellTall / LOOKS];
	const [firstColumn, lastColumn] = placesInside(minX - left, maxX - left, wide);
	const [firstRow, lastRow] = placesInside(minY - top, maxY - top, tall);
	const { dither, shift, isStaggered } = finish;
	const boldness = boldnessOf(finish);
	const mix = mixerFor(palette, boldness > 0 ? 1 : FURTHEST_MIX);
	const evenTo = lerp(AN_EDGE, AN_EDGE * 6, boldness);
	const at = new Uint16Array(columns * rows);
	const mixes = new Int32Array(columns * rows);
	const across = columns * LOOKS;
	const looks: TColor[] = [];
	const nears = new Int32Array(LOOKS * LOOKS);

	for (let y = 0; y < rows; y++) {
		// A row that's half a pixel along is read there: half a pixel is one place.
		const along = isStaggered && y % 2 === 1 ? 1 : 0;

		for (let x = 0; x < columns; x++) {
			let [best, most] = [0, 0];

			for (let k = 0; k < nears.length; k++) {
				const column = clamp(x * LOOKS + (k % LOOKS) + along, firstColumn, lastColumn);
				const row = clamp(y * LOOKS + Math.floor(k / LOOKS), firstRow, lastRow);
				const i = (row * across + column) * 4;
				looks[k] = toned([seen[i] * 255, seen[i + 1] * 255, seen[i + 2] * 255], finish);
				nears[k] = mix(looks[k][0], looks[k][1], looks[k][2]) & 1023;
				let alike = 0;

				for (let j = 0; j <= k; j++) {
					alike += nears[j] === nears[k] ? 1 : 0;
				}

				if (alike > most) {
					[best, most] = [nears[k], alike];
				}
			}

			const sum = [0, 0, 0];
			let isEven = boldness > 0 || most === nears.length;

			for (let k = 0; k < nears.length; k++) {
				for (let c = 0; c < 3; c++) {
					sum[c] += looks[k][c] / nears.length;
					isEven &&= Math.abs(looks[k][c] - looks[0][c]) <= evenTo;
				}
			}

			at[y * columns + x] = best;
			// Dots are for colors that change little by little, never for an edge.
			mixes[y * columns + x] = isEven ? mix(sum[0], sum[1], sum[2]) : best;
		}
	}

	if (finish.isTidied) {
		const before = at.slice();

		for (let y = 1; y < rows - 1; y++) {
			for (let x = 1; x < columns - 1; x++) {
				const i = y * columns + x;
				const round = [i - 1, i + 1, i - columns, i + columns].map((one) => before[one]);
				const alike = round.filter((one) => one === before[i]).length;
				const other = round.find((one, k) => round.indexOf(one) !== k);

				if (alike === 0 && other !== undefined) {
					at[i] = other;
					mixes[i] = other;
				}
			}
		}
	}

	if (dither > 0) {
		const thresholdAt = THRESHOLDS[finish.ditherStyle];

		for (let i = 0; i < at.length; i++) {
			const [near, other, share] = [
				mixes[i] & 1023,
				(mixes[i] >> 10) & 1023,
				(mixes[i] >> 20) / 1000,
			];
			// With less of it, only what's nearly halfway between two colors still gets dots.
			const amount = 0.5 - (0.5 - share) / clamp(dither * 2, 0.02, 1);

			if (mixes[i] !== at[i] && amount > FEWEST_DOTS) {
				const threshold = thresholdAt(i % columns, Math.floor(i / columns)) + shift;
				at[i] = modulo(threshold, 1) < amount ? other : near;
			}
		}
	}

	return at;
};

/** Where an edge runs, the lighter side of it takes the line's color. */
const outlined = (
	at: Uint16Array,
	{ columns, rows }: TPixelGrid,
	palette: TColor[],
	line: number,
	strength: number,
) => {
	const labs = palette.map((color) => labOf(hexOf(color)));
	const least = lerp(0.5, 0.06, strength ** 0.6);
	const isEdge = palette.map((_, i) =>
		palette.map((__, j) => labs[i][0] >= labs[j][0] && gapOf(labs[i], labs[j]) > least),
	);
	const made = at.slice();

	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < columns; x++) {
			const i = y * columns + x;
			const edges = isEdge[at[i]];

			if (
				(x > 0 && edges[at[i - 1]]) ||
				(x < columns - 1 && edges[at[i + 1]]) ||
				(y > 0 && edges[at[i - columns]]) ||
				(y < rows - 1 && edges[at[i + columns]])
			) {
				made[i] = line;
			}
		}
	}

	return made;
};

/** The pixels as one picture; twice as many across where every other row lies half of one along. */
const pictureOf = (
	at: Uint16Array,
	{ columns, rows }: TPixelGrid,
	palette: TColor[],
	isStaggered: boolean,
): IPixelPicture => {
	const table = Uint8Array.from(palette.flat());

	if (!isStaggered) {
		return { width: columns, height: rows, at, table };
	}

	const width = columns * 2;
	const halves = new Uint16Array(width * rows);

	for (let i = 0; i < halves.length; i++) {
		const y = Math.floor(i / width);
		halves[i] = at[y * columns + Math.max(Math.floor(((i % width) - (y % 2)) / 2), 0)];
	}

	return { width, height: rows, at: halves, table };
};

/** A browser takes many times as long over thousands of slanted sides at once as over a few hundred. */
const DIAMONDS_AT_ONCE = 256;

/** The pixels as marks by themselves, a color at a time, on their paper. */
const marksOf = (
	at: Uint16Array,
	{ columns, cellWide, cellTall, left, top }: TPixelGrid,
	palette: TColor[],
	{ shape, pixelScale, isStaggered }: TPixelsFinish,
): IDrawItem[] => {
	const places = palette.map((): number[] => []);

	for (let i = 0; i < at.length; i++) {
		const y = Math.floor(i / columns);
		const along = (i % columns) + 0.5 + (isStaggered && y % 2 === 1 ? 0.5 : 0);
		// Laid out as if they were as wide as tall, and drawn that much wider.
		places[at[i]].push(along * cellTall, top + (y + 0.5) * cellTall);
	}

	const size = cellTall * pixelScale * (shape === "diamond" ? 1.2 : 1);
	const matrix: TMatrix = [cellWide / cellTall, 0, 0, 1, left, 0];

	return places.flatMap((spots, i) => {
		const each = shape === "diamond" ? DIAMONDS_AT_ONCE * 2 : spots.length;

		return Array.from({ length: Math.ceil(spots.length / Math.max(each, 1)) }, (_, part) => {
			const some = Float64Array.from(spots.slice(part * each, (part + 1) * each));

			return { ...filled([["D", shape, size, some]], hexOf(palette[i])), matrix };
		});
	});
};

/** Each pixel's lit and shaded sides, all of a side as one line after the other. */
const reliefOf = (
	{ columns, rows, cellWide, cellTall, left, top }: TPixelGrid,
	strength: number,
	isStaggered: boolean,
): IDrawItem[] => {
	const width = Math.min(cellWide, cellTall) * lerp(0.08, 0.2, strength);
	const [right, foot] = [left + (columns + 0.5) * cellWide, top + rows * cellTall];
	const [lit, shaded]: TPath[] = [[], []];

	for (let row = 0; row < rows; row++) {
		const y = top + row * cellTall;
		lit.push(["M", left, y + width / 2], ["L", right, y + width / 2]);
		shaded.push(["M", left, y + cellTall - width / 2], ["L", right, y + cellTall - width / 2]);
	}

	for (const along of isStaggered ? [0, 0.5] : [0]) {
		for (let column = 0; column <= columns; column++) {
			const x = left + (column + along) * cellWide;
			const sides: [TPath, number][] = [
				[lit, x + width / 2],
				[shaded, x - width / 2],
			];

			for (const [path, at] of sides) {
				if (!isStaggered) {
					path.push(["M", at, top], ["L", at, foot]);
					continue;
				}

				for (let row = along === 0 ? 0 : 1; row < rows; row += 2) {
					path.push(["M", at, top + row * cellTall], ["L", at, top + (row + 1) * cellTall]);
				}
			}
		}
	}

	const drawn = (path: TPath, color: string): IDrawItem => ({
		path,
		matrix: IDENTITY,
		stroke: {
			paint: { kind: "solid", color: withAlpha(color, strength * 0.42) },
			width,
			cap: "butt",
			join: "miter",
			dash: null,
			dashOffset: 0,
		},
	});

	return [drawn(lit, "#ffffff"), drawn(shaded, "#000000")];
};

/** Made of pixels by the colors seen in their places (`readForPixels()`). */
export const inPixels = (
	seen: Float32Array,
	grid: TPixelGrid,
	finish: TPixelsFinish,
	sheet: IFinishSheet,
	shadesNow: () => IShade[],
	printedIn: IPrintedIn | null,
): IDrawGroup[] => {
	const { shape, pixelScale, isStaggered, relief, outline, outlineColor } = finish;
	const picked = wellApart(paletteOf(finish, sheet, shadesNow, printedIn), boldnessOf(finish));
	let at = colorsIn(seen, grid, finish, picked, sheet.box);
	let palette = picked;

	if (outline > 0) {
		const darkest = picked.reduce((least, color) =>
			labOf(hexOf(color))[0] < labOf(hexOf(least))[0] ? color : least,
		);
		palette = [...picked, outlineColor ? colorOf(outlineColor) : darkest];
		at = outlined(at, grid, palette, picked.length, outline);
	}

	const items: IDrawItem[] = [];
	const isWhole = shape === "square" && pixelScale >= 1;

	if (isWhole) {
		const { columns, rows, cellWide, cellTall, left, top } = grid;
		items.push(
			filled(boxPath(sheet.box), {
				kind: "pixels",
				picture: pictureOf(at, grid, palette, isStaggered),
				x: left,
				y: top,
				width: columns * cellWide,
				height: rows * cellTall,
				isWhole: false,
			}),
		);
	} else {
		const paper =
			finish.paperColor ??
			hexOf(toned(colorOf(printedIn?.paper ?? sheet.colors[0] ?? "#000000"), finish));
		items.push(filled(boxPath(sheet.box), paper), ...marksOf(at, grid, palette, finish));
	}

	if (relief > 0 && isWhole) {
		items.push(...reliefOf(grid, relief, isStaggered));
	}

	const cut = sheetCut(sheet);
	const group = laid(sheet, finish.id, items);

	return [{ ...group, clips: [...(group.clips ?? []), ...cut] }];
};
