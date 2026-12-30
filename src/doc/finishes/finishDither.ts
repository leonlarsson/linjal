import { hexOfRgb, labOf, rgbOf } from "#/lib/color";
import {
	applyMatrix,
	around,
	centerOf,
	clamp,
	degToRad,
	IDENTITY,
	invert,
	lerp,
	mod,
	multiply,
	rotation,
	type TMatrix,
} from "#/lib/math";
import { distance3 } from "#/lib/vector3";

import type { IDrawGroup, IDrawItem } from "../display/drawList";
import { levelsFor, SPREADS, thresholdOf } from "../patterns/dither/ditherLevels";
import { matcherOf, type TMatcher } from "../pixels/paint/fromPicture";
import type { TColor } from "../pixels/paint/ramps";

import { boxPath, filled, type IFinishSheet, laid, sheetCut, unitOf } from "./finishParts";
import type { TFinish } from "./finishSchema";
import {
	type IPrintedIn,
	type IShade,
	mixerFor,
	paletteOf,
	readAt,
	sizeOf,
	toned,
} from "./pictureColors";

/**
 * The picture in fine specks of a few colors.
 * With inks each place takes one by how light it is, else by which of the picture's colors it's near.
 * The ways to break up what lies between are those of the Dither pattern (`levelsFor()`).
 */

type TDitherFinish = Extract<TFinish, { kind: "dither" }>;

/** The most specks there are: as one small picture, or each a mark of its own. */
const MOST_SPECKS = 260_000;
const MOST_MARKS = 70_000;
/** Fewer specks than this of another color look like dirt on it. */
const FEWEST = 0.03;
/** How far it keeps from colors far apart: a dither is meant to be seen, so less than pixels do. */
const QUIETNESS = 0.25;
/** How much light specks of two colors side by side come to: 3 as measured, 1 as a thumbnail has it. */
const LIGHT_ADDS_BY = 2.2;
/** How far round a place its surroundings are, in specks. */
const ROUND = 3;
/** What share of a picture may lie past its darkest and its lightest ink. */
const PAST_ENDS = 0.01;
/** A color on less of a picture than this isn't picked to draw it in, and one this near another neither. */
const SELDOM = 0.0015;
const ALIKE = 0.05;
const MARKS_AT_ONCE = 512;

const isPlain = ({ shape, speckScale }: Pick<TDitherFinish, "shape" | "speckScale">) =>
	shape === "square" && speckScale === 1;

const finestOf = (finish: TDitherFinish, width: number, height: number) =>
	Math.sqrt((width * height) / ((isPlain(finish) ? MOST_SPECKS : MOST_MARKS) * finish.stretch));

/** The smallest specks a picture of this size can be made of, as the finish's `size` says them. */
export const finestDitherSize = (
	finish: TDitherFinish,
	{ width, height }: { width: number; height: number },
) => {
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };

	// To a half, as its slider steps.
	return Math.ceil((finestOf(finish, width, height) / unitOf(box)) * 2 - 1e-6) / 2;
};

/** How a sheet is parted into specks: `turned` takes a place among them to where it lies on the sheet. */
export const ditherGrid = (finish: TDitherFinish, sheet: IFinishSheet) => {
	const { width, height } = sizeOf(sheet);
	const wanted = Math.max(finish.size * sheet.unit, finestOf(finish, width, height));
	const whole = (size: number) => (size >= 3 ? Math.round(size) : size);
	const [cellWide, cellTall] = [whole(wanted * finish.stretch), whole(wanted)];
	const angle = degToRad(finish.angle);
	const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
	const columns = Math.max(Math.ceil((width * cos + height * sin) / cellWide - 1e-6), 1);
	const rows = Math.max(Math.ceil((width * sin + height * cos) / cellTall - 1e-6), 1);
	const [x, y] = centerOf(sheet.box);
	const turned: TMatrix = finish.angle === 0 ? IDENTITY : around([x, y], rotation(angle));

	return {
		columns,
		rows,
		cellWide,
		cellTall,
		left: x - (columns * cellWide) / 2,
		top: y - (rows * cellTall) / 2,
		turned,
	};
};
type TDitherGrid = ReturnType<typeof ditherGrid>;

/** The color of each speck's place, red, green and blue from 0 to 255. */
export const readForDither = (
	groups: IDrawGroup[],
	{ columns, rows, cellWide, cellTall, left, top, turned }: TDitherGrid,
	sheet: IFinishSheet,
): Float32Array => {
	const toPlaces: TMatrix = [1 / cellWide, 0, 0, 1 / cellTall, -left / cellWide, -top / cellTall];
	const back = invert(turned);
	const seen = readAt(groups, sheet, columns, rows, multiply(toPlaces, back));
	const { minX, minY, maxX, maxY } = sheet.box;
	const [reachX, reachY] = [
		(Math.abs(turned[0]) * cellWide + Math.abs(turned[2]) * cellTall) / 2,
		(Math.abs(turned[1]) * cellWide + Math.abs(turned[3]) * cellTall) / 2,
	];
	const inside = (value: number, from: number, to: number, reach: number) =>
		value >= from + reach - 1e-6 && value <= to - reach + 1e-6
			? value
			: clamp(
					value,
					Math.min(from + reach * 2.01, (from + to) / 2),
					Math.max(to - reach * 2.01, (from + to) / 2),
				);
	const read = new Float32Array(columns * rows * 3);

	for (let i = 0; i < columns * rows; i++) {
		const [x, y] = applyMatrix(turned, [
			left + ((i % columns) + 0.5) * cellWide,
			top + (Math.floor(i / columns) + 0.5) * cellTall,
		]);
		// One the picture's edge cuts through goes by what's inside it: there may be nothing outside.
		const [nearX, nearY] = [inside(x, minX, maxX, reachX), inside(y, minY, maxY, reachY)];
		let from = i;

		if (nearX !== x || nearY !== y) {
			const [across, down] = applyMatrix(back, [nearX, nearY]);
			from =
				clamp(Math.floor((down - top) / cellTall), 0, rows - 1) * columns +
				clamp(Math.floor((across - left) / cellWide), 0, columns - 1);
		}

		for (let k = 0; k < 3; k++) {
			read[i * 3 + k] = seen[from * 4 + k] * 255;
		}
	}

	return read;
};

/** Each place as far again from what's round it, so small things and edges stay to be seen. */
const sharpened = (
	read: Float32Array,
	{ columns, rows }: TDitherGrid,
	strength: number,
): Float32Array => {
	if (strength === 0) {
		return read;
	}

	/** Every place as the middle of those round it, along rows or columns, by a sum that slides along. */
	const smoothed = (
		from: Float32Array,
		lines: number,
		long: number,
		line: number,
		step: number,
	) => {
		const to = new Float32Array(from.length);

		for (let one = 0; one < lines; one++) {
			for (let k = 0; k < 3; k++) {
				const at = (place: number) => from[(one * line + clamp(place, 0, long - 1) * step) * 3 + k];
				let sum = 0;

				for (let place = -ROUND; place <= ROUND; place++) {
					sum += at(place);
				}

				for (let place = 0; place < long; place++) {
					to[(one * line + place * step) * 3 + k] = sum / (ROUND * 2 + 1);
					sum += at(place + ROUND + 1) - at(place - ROUND);
				}
			}
		}

		return to;
	};
	const round = smoothed(smoothed(read, rows, columns, columns, 1), columns, rows, 1, columns);

	return read.map((value, i) => clamp(value + (value - round[i]) * strength, 0, 255));
};

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
	const share = i / 255;

	return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
});

/** How light a color looks, from 0 to 1. */
const lightOf = (r: number, g: number, b: number) =>
	Math.cbrt(
		0.2126 * LINEAR[Math.round(r)] +
			0.7152 * LINEAR[Math.round(g)] +
			0.0722 * LINEAR[Math.round(b)],
	);

const endsOf = (shades: IShade[]): [number, number] => {
	const all = shades
		.map(({ color: [r, g, b], count }) => ({ light: lightOf(r, g, b), count }))
		.sort((one, other) => one.light - other.light);
	const most = all.reduce((sum, { count }) => sum + count, 0) * PAST_ENDS;
	const endOf = (from: typeof all) => {
		let past = 0;

		return from.find(({ count }) => {
			past += count;

			return past > most;
		})?.light;
	};

	return [endOf(all) ?? 0, endOf([...all].reverse()) ?? 1];
};

/** Colors of the picture that lie far apart, its darkest first: those between them are made of specks. */
const farApart = (shades: IShade[], most: number): TColor[] => {
	const least = shades.reduce((sum, { count }) => sum + count, 0) * SELDOM;
	const often = shades.filter(({ count }) => count >= least);
	const all = (often.length > 1 ? often : shades).map(({ color, count }) => ({
		color,
		weight: count ** 0.12,
		lab: labOf(hexOfRgb(color)),
	}));

	if (all.length === 0) {
		return [[0, 0, 0]];
	}

	const kept = [all.reduce((dark, one) => (one.lab[0] < dark.lab[0] ? one : dark))];
	const gaps = all.map(({ lab }) => distance3(lab, kept[0].lab));

	while (kept.length < most) {
		const next = gaps.reduce(
			(far, gap, i) => (gap * all[i].weight > gaps[far] * all[far].weight ? i : far),
			0,
		);

		if (gaps[next] < ALIKE) {
			break;
		}

		kept.push(all[next]);
		all.forEach(({ lab }, i) => {
			gaps[i] = Math.min(gaps[i], distance3(lab, all[next].lab));
		});
	}

	return kept.map(({ color }) => color);
};

const paletteIn = (
	finish: TDitherFinish,
	sheet: IFinishSheet,
	shadesNow: () => IShade[],
	printedIn: IPrintedIn | null,
): TColor[] => {
	const { palette, inks, colorCount } = finish;

	if (palette === "inks") {
		return inks.map(({ color }) => rgbOf(color));
	}

	if (palette === "own" && !printedIn) {
		const shades = sheet.atRest?.shades ?? shadesNow();

		return farApart(
			shades.map(({ color, count }) => ({ color: toned(color, finish), count })),
			Math.round(colorCount),
		);
	}

	return paletteOf({ ...finish, palette }, sheet, shadesNow, printedIn);
};

/** How far along its inks each place is by how light it is, from the darkest at 0 to the lightest at 1. */
const tonesIn = (
	read: Float32Array,
	finish: TDitherFinish,
	inks: TColor[],
	[darkest, lightest]: [number, number],
) => {
	const lights = inks.map(([r, g, b]) => lightOf(r, g, b));
	const [from, to] = [lights[0], lights[lights.length - 1]];
	const given = lights.map((light) => light ** LIGHT_ADDS_BY);
	const { brightness, contrast, inverts } = finish;
	const tones = new Float64Array(read.length / 3);
	// A picture of one color has nothing to part, so it's as light as it is.
	const isFlat = lightest - darkest < 0.02;

	for (let i = 0; i < tones.length; i++) {
		const light = lightOf(read[i * 3], read[i * 3 + 1], read[i * 3 + 2]);
		const share = isFlat ? light : (light - darkest) / (lightest - darkest);
		const wanted = clamp((share - 0.5) * contrast + 0.5 + brightness * 0.6, 0, 1);
		const light2 = lerp(from, to, inverts ? 1 - wanted : wanted) ** LIGHT_ADDS_BY;
		let step = 0;

		while (step < given.length - 2 && light2 > given[step + 1]) {
			step += 1;
		}

		const way = given[step + 1] - given[step];
		const along = way > 1e-6 ? clamp((light2 - given[step]) / way, 0, 1) : 0;
		const kept = along < FEWEST ? 0 : along > 1 - FEWEST ? 1 : along;
		tones[i] = (step + kept) / (given.length - 1);
	}

	return tones;
};

/** Which of a few colors each place takes, each color between two made of specks of both. */
const mixedIn = (
	read: Float32Array,
	{ columns }: TDitherGrid,
	finish: TDitherFinish,
	palette: TColor[],
) => {
	const mix = mixerFor(palette, 1, QUIETNESS);
	const thresholdAt = thresholdOf(finish.method, finish.seed);
	const at = new Uint8Array(read.length / 3);

	for (let i = 0; i < at.length; i++) {
		const [r, g, b] = toned([read[i * 3], read[i * 3 + 1], read[i * 3 + 2]], finish);
		const mixed = mix(r, g, b);
		const [near, other, share] = [mixed & 1023, (mixed >> 10) & 1023, (mixed >> 20) / 1000];

		if (share < FEWEST || near === other) {
			at[i] = near;
			continue;
		}

		const placed = thresholdAt(i % columns, Math.floor(i / columns));
		const threshold = lerp(0.5, mod(placed + finish.shift, 1), finish.strength);
		// By which comes first, not by which is nearer, or the specks change places halfway between two.
		const [low, high] = [Math.min(near, other), Math.max(near, other)];
		at[i] = threshold < (near === high ? 1 - share : share) ? high : low;
	}

	return at;
};

/** The same, each place handing what it was off by to those after it. */
const passedOnIn = (
	read: Float32Array,
	{ columns, rows }: TDitherGrid,
	finish: TDitherFinish,
	palette: TColor[],
	{ indexOf }: TMatcher,
) => {
	const spread = SPREADS[finish.method] ?? [];
	const errors = new Float32Array(columns * (rows + 2) * 3);
	const at = new Uint8Array(columns * rows);
	const wanted = [0, 0, 0];

	for (let row = 0; row < rows; row++) {
		for (let place = 0; place < columns; place++) {
			// There and back, as a field is mown, or the specks run together in slanting worms.
			const way = row % 2 === 0 ? 1 : -1;
			const column = way === 1 ? place : columns - 1 - place;
			const i = row * columns + column;
			const own = toned([read[i * 3], read[i * 3 + 1], read[i * 3 + 2]], finish);

			for (let k = 0; k < 3; k++) {
				wanted[k] = clamp(own[k] + errors[i * 3 + k] * finish.strength, 0, 255);
			}

			at[i] = indexOf(wanted[0], wanted[1], wanted[2]);
			const color = palette[at[i]];

			for (const [dx, dy, share] of spread) {
				const next = column + dx * way;

				if (next >= 0 && next < columns) {
					for (let k = 0; k < 3; k++) {
						errors[((row + dy) * columns + next) * 3 + k] += (wanted[k] - color[k]) * share;
					}
				}
			}
		}
	}

	return at;
};

const matchers = new Map<string, TMatcher>();
const matcherFor = (palette: TColor[]) => {
	const key = palette.join(";");
	const matcher = matchers.get(key) ?? matcherOf(palette);
	matchers.delete(key);
	matchers.set(key, matcher);

	if (matchers.size > 4) {
		matchers.delete([...matchers.keys()][0]);
	}

	return matcher;
};

const byLight = (colors: TColor[]) =>
	[...colors].sort((one, other) => labOf(hexOfRgb(one))[0] - labOf(hexOfRgb(other))[0]);

/** Each speck as a mark of its own, but for those in the paper's color. */
const marksOf = (
	at: Uint8Array,
	{ columns, cellWide, cellTall, left, top }: TDitherGrid,
	palette: TColor[],
	paper: number,
	{ shape, speckScale }: TDitherFinish,
): IDrawItem[] => {
	const places = palette.map((): number[] => []);

	for (let i = 0; i < at.length; i++) {
		if (at[i] !== paper) {
			// Laid out as if they were as wide as tall, and drawn that much wider.
			places[at[i]].push(
				((i % columns) + 0.5) * cellTall,
				top + (Math.floor(i / columns) + 0.5) * cellTall,
			);
		}
	}

	const size = cellTall * speckScale * (shape === "diamond" ? 1.2 : 1);
	const matrix: TMatrix = [cellWide / cellTall, 0, 0, 1, left, 0];

	return places.flatMap((spots, i) =>
		Array.from({ length: Math.ceil(spots.length / (MARKS_AT_ONCE * 2)) }, (_, part) => {
			const some = Float64Array.from(
				spots.slice(part * MARKS_AT_ONCE * 2, (part + 1) * MARKS_AT_ONCE * 2),
			);

			// Marks past their places lie over each other, which would cut holes in both.
			return {
				...filled([["D", shape, size, some]], hexOfRgb(palette[i]), speckScale > 1),
				matrix,
			};
		}),
	);
};

/** Made of specks by the colors seen in their places (`readForDither()`). */
export const inDither = (
	seen: Float32Array,
	grid: TDitherGrid,
	finish: TDitherFinish,
	sheet: IFinishSheet,
	shadesNow: () => IShade[],
	printedIn: IPrintedIn | null,
): IDrawGroup[] => {
	const { columns, rows, cellWide, cellTall, left, top, turned } = grid;
	const { method, seed, strength, shift } = finish;
	const read = sharpened(seen, grid, finish.sharpness);
	const isByLight = finish.palette === "inks";
	const palette = byLight(paletteIn(finish, sheet, shadesNow, printedIn));
	const shades = () =>
		printedIn
			? [printedIn.paper, printedIn.ink].map((color) => ({ color: rgbOf(color), count: 1 }))
			: (sheet.atRest?.shades ?? shadesNow());
	const ends = isByLight ? endsOf(shades()) : ([0, 1] as [number, number]);
	const levelsIn = (from: Float32Array, across: number, down: number) =>
		levelsFor(
			method,
			{ seed, levels: palette.length - 1, strength, shift },
			across,
			down,
			tonesIn(from, finish, palette, ends),
		);
	const at = isByLight
		? levelsIn(read, columns, rows)
		: SPREADS[method]
			? passedOnIn(read, grid, finish, palette, matcherFor(palette))
			: mixedIn(read, grid, finish, palette);
	const [across, down] = [columns * cellWide, rows * cellTall];
	let items: IDrawItem[];

	if (isPlain(finish)) {
		items = [
			{
				...filled(boxPath({ minX: left, minY: top, maxX: left + across, maxY: top + down }), {
					kind: "pixels",
					picture: {
						width: columns,
						height: rows,
						at: Uint16Array.from(at),
						table: Uint8Array.from(palette.flat()),
					},
					x: left,
					y: top,
					width: across,
					height: down,
					isWhole: true,
				}),
				matrix: turned,
			},
		];
	} else {
		const ground = rgbOf(printedIn?.paper ?? sheet.colors[0] ?? sheet.ground ?? "#000000");
		const paper = isByLight
			? levelsIn(Float32Array.from(ground), 1, 1)[0]
			: matcherFor(palette).indexOf(...(toned(ground, finish) as [number, number, number]));
		items = [
			filled(boxPath(sheet.box), hexOfRgb(palette[paper])),
			...marksOf(at, grid, palette, paper, finish).map((item) => ({
				...item,
				matrix: multiply(turned, item.matrix),
			})),
		];
	}

	const group = laid(sheet, finish.id, items);

	return [{ ...group, clips: [...(group.clips ?? []), ...sheetCut(sheet)] }];
};
