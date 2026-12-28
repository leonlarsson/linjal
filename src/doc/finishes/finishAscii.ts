import { mixColors, parseColor, toHex } from "#/lib/color";
import { clamp, invert, lerp, multiply, type TMatrix } from "#/lib/math";

import { type IDrawGroup, type IDrawItem } from "../display/drawList";
import type { TMarkOutline } from "../geometry/path";
import { characterMark } from "../text/characters";

import {
	CHARACTER_SETS,
	characterCell,
	finestTyped,
	LEANS,
	leanOf,
	restlessAt,
	throwsAt,
} from "./asciiCharacters";
import { boxPath, filled, type IFinishSheet, laid, sheetCut, unitOf } from "./finishParts";
import { type TFinish } from "./finishSchema";
import { lightOfPicture } from "./pictureLight";

/**
 * The picture typed in characters: read in a grid, and each place of it given one with as much ink
 * as that place stands out from the picture's ground. Nothing of the picture itself is left under
 * them. The characters are those of the ASCII pattern (`doc/finishes/asciiCharacters.ts`).
 */

type TAsciiFinish = Extract<TFinish, { kind: "ascii" }>;

/** How many places of the picture are read for each character, across and down. */
const [ACROSS, DOWN] = [2, 2];
/** How many levels of red, green and blue the characters come in. */
const LEVELS = 11;
/** How many steps of strength what's behind them comes in. */
const BACK_STEPS = 8;
/** How many sizes they come in where strong ones are larger. */
const SWELLS = 4;
/** How many times they're typed over in a turn. */
const BEATS = 24;
/** Below this a place is left empty. */
const LEAST = 0.035;
/** A picture whose colors all lie close to its ground is typed as if one were at least this far. */
const LEAST_REACH = 0.3;

const rgbOf = (color: string) => {
	const { r, g, b } = parseColor(color);

	return [r / 255, g / 255, b / 255];
};

/** How far apart two colors are to the eye, 0 for the same and 1 for black and white. */
const apart = (r: number, g: number, b: number, [r2, g2, b2]: number[]) =>
	Math.sqrt(0.3 * (r - r2) ** 2 + 0.59 * (g - g2) ** 2 + 0.11 * (b - b2) ** 2);

/** The color as far away from the paper as it goes and still is that color, or `share` of the way. */
const strongest = (color: number[], paper: number[], share: number) => {
	const ways = color.map((value, k) => value - paper[k]);
	const most = Math.min(
		...ways.map((way, k) => (Math.abs(way) < 0.02 ? 4 : ((way > 0 ? 1 : 0) - paper[k]) / way)),
		4,
	);

	return ways.map((way, k) => clamp(paper[k] + way * lerp(1, Math.max(most, 1), share), 0, 1));
};

const hexOf = ([r, g, b]: number[]) => toHex({ r: r * 255, g: g * 255, b: b * 255, a: 1 });

const thousandths = (value: number) => Math.round(value * 1000) / 1000 + 0;

/** The smallest characters a picture of this size can be typed in, as the finish's `size` says them. */
export const finestAsciiSize = (
	finish: TAsciiFinish,
	{ width, height }: { width: number; height: number },
) => {
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };

	return Math.ceil(finestTyped(box, finish) / unitOf(box) - 1e-6);
};

/** How a sheet is parted into characters. */
export const typingGrid = (finish: TAsciiFinish, { box, unit }: IFinishSheet) => {
	const [width, height] = [Math.max(box.maxX - box.minX, 1), Math.max(box.maxY - box.minY, 1)];
	// Whole characters across and down, sharing the box out between them.
	const [wide, tall] = characterCell(finish);
	const wanted = Math.max(finish.size * unit, finestTyped(box, finish));
	const columns = Math.max(Math.round(width / (wanted * wide)), 1);
	const rows = Math.max(Math.round(height / (wanted * tall)), 1);

	return { columns, rows, cellWide: width / columns, cellTall: height / rows };
};

type TTypingGrid = ReturnType<typeof typingGrid>;

/** The color of every place of a sheet it's to be typed by: most of what typing takes. */
export const readForTyping = (
	groups: IDrawGroup[],
	{ columns, rows, cellWide, cellTall }: TTypingGrid,
	sheet: IFinishSheet,
) => {
	const [byX, byY] = [ACROSS / cellWide, DOWN / cellTall];
	const { box } = sheet;
	const toPlaces: TMatrix = [byX, 0, 0, byY, -box.minX * byX, -box.minY * byY];

	return lightOfPicture(groups, {
		width: columns * ACROSS,
		height: rows * DOWN,
		matrix: multiply(toPlaces, invert(sheet.matrix)),
		ground: sheet.ground ?? sheet.colors[0] ?? "#000000",
	});
};

/** Typed by the colors seen in its places (`readForTyping()`). */
export const typed = (
	seen: Float32Array,
	{ columns, rows, cellWide, cellTall }: TTypingGrid,
	finish: TAsciiFinish,
	sheet: IFinishSheet,
	/** What the picture is drawn on, where that isn't its first color: what it was printed on. */
	printedOn: string | null,
): IDrawGroup[] => {
	const { box, unit } = sheet;
	const groundColor = printedOn ?? sheet.colors[0] ?? sheet.ground ?? "#000000";
	const ground = rgbOf(groundColor);
	const paperColor = finish.paperColor ?? groundColor;
	const paper = rgbOf(paperColor);
	const across = columns * ACROSS;
	const [wide, tall] = characterCell(finish);
	// Blocks touch each other, so they fill the larger way and lap a hair; letters keep to the smaller.
	const fitted =
		finish.characters === "blocks"
			? Math.max(cellWide / wide, cellTall / tall) * 1.02
			: Math.min(cellWide / wide, cellTall / tall);
	const size = fitted * finish.characterScale;

	// By the colors the picture is set in, not those in it now, or one that moves would flicker.
	const reach = sheet.colors.reduce((far, color) => {
		const [r, g, b] = rgbOf(color);

		return Math.max(far, apart(r, g, b, ground));
	}, LEAST_REACH);
	const tones = new Float32Array(columns * rows);
	/** Each place's color, in levels: one number for the three. */
	const colors = new Int32Array(columns * rows);

	for (let i = 0; i < tones.length; i++) {
		const [column, row] = [i % columns, Math.floor(i / columns)];
		let [most, sum, weight, r, g, b] = [0, 0, 0, 0, 0, 0];

		for (let place = 0; place < ACROSS * DOWN; place++) {
			const y = row * DOWN + Math.floor(place / ACROSS);
			const at = (y * across + column * ACROSS + (place % ACROSS)) * 4;
			const far = apart(seen[at], seen[at + 1], seen[at + 2], ground);
			most = Math.max(most, far);
			sum += far;
			// What stands out is what's typed, so its color counts and not the ground's round it.
			const counts = far ** 2 + 1e-5;
			weight += counts;
			r += seen[at] * counts;
			g += seen[at + 1] * counts;
			b += seen[at + 2] * counts;
		}

		// A hairline is a small part of its place and would be gone from an average.
		const far = lerp(sum / (ACROSS * DOWN), most, 0.4) / reach;
		const tone = clamp(far, 0, 1) ** 0.8;
		tones[i] =
			tone < LEAST ? 0 : clamp((tone - 0.5) * finish.contrast + 0.5 + finish.brightness, 0, 1);
		const [red, green, blue] = strongest(
			[r / weight, g / weight, b / weight],
			paper,
			1 - finish.fade,
		).map((one) => Math.round(one * LEVELS));
		colors[i] = (red * (LEVELS + 1) + green) * (LEVELS + 1) + blue;
	}

	const set = CHARACTER_SETS[finish.characters];
	const all = [...set, ...LEANS];
	const swells = finish.swell > 0 ? SWELLS : 1;
	/** How strong an ink is where a place stands out so much, in as many steps as colors have levels. */
	const inkSteps = LEVELS;
	const knownColors = new Map<number, string>();
	const colorOf = (level: number) => {
		let color = knownColors.get(level);

		if (!color) {
			if (finish.inks === "one") {
				const sunk = finish.fade * (1 - level / inkSteps) ** 1.4;
				color = mixColors(finish.color, paperColor, sunk * 0.85);
			} else {
				const [rest, blue] = [Math.floor(level / (LEVELS + 1)), level % (LEVELS + 1)];
				const own = [Math.floor(rest / (LEVELS + 1)), rest % (LEVELS + 1), blue];
				color = hexOf(own.map((one) => one / LEVELS));
			}

			knownColors.set(level, color);
		}

		return color;
	};

	const marks = new Map<number, number[]>();
	const backs = new Map<number, number[]>();
	const spotsIn = (lots: Map<number, number[]>, key: number) => {
		const spots = lots.get(key) ?? [];
		lots.set(key, spots);

		return spots;
	};
	const beat = Math.round(finish.shift * BEATS);

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const i = row * columns + column;
			let tone = tones[i];

			if (tone < LEAST) {
				continue;
			}

			const next = throwsAt(column, row, finish.seed);
			const [picked, often] = [next(), next()];
			const stray = (restlessAt(picked, often, beat, BEATS) - 0.5) * finish.unrest * 2.4;
			let glyph = clamp(Math.floor(tone * set.length + stray), 0, set.length - 1);
			const isInside = column > 0 && row > 0 && column < columns - 1 && row < rows - 1;

			if (finish.edgeStrength > 0 && isInside) {
				const gx = tones[i + 1] - tones[i - 1];
				const gy = (tones[i + columns] - tones[i - columns]) * (cellWide / cellTall);

				if (Math.hypot(gx, gy) > lerp(0.7, 0.05, finish.edgeStrength ** 0.6)) {
					glyph = set.length + leanOf(gx, gy);
					tone = Math.max(tone, 0.6);
				}
			}

			const level = finish.inks === "one" ? Math.round(tone * inkSteps) : colors[i];
			const swell = Math.min(Math.floor(tone * swells), swells - 1);
			const x = thousandths(box.minX + (column + 0.5) * cellWide);
			const y = thousandths(box.minY + (row + 0.5) * cellTall);
			spotsIn(marks, (level * all.length + glyph) * swells + swell).push(x, y);

			if (finish.backlight > 0) {
				// As faint as its place is, or where faint places end would show as an edge.
				spotsIn(backs, level * (BACK_STEPS + 1) + Math.round(tone * BACK_STEPS)).push(x, y);
			}
		}
	}

	const inOrder = (lots: Map<number, number[]>) => [...lots].sort(([a], [b]) => a - b);
	const markOf = (
		outline: TMarkOutline,
		spots: number[],
		color: string,
		across: number,
		tallness?: number,
	): IDrawItem => {
		const places = Float64Array.from(spots);

		return filled(
			[
				tallness === undefined
					? ["D", outline, across, places]
					: ["D", outline, across, places, tallness],
			],
			color,
			true,
		);
	};
	// They lap a hair, so no line shows between them.
	const lap = 0.02 * cellWide;
	const behind = inOrder(backs).map(([key, spots]) =>
		markOf(
			"square",
			spots,
			mixColors(
				paperColor,
				colorOf(Math.floor(key / (BACK_STEPS + 1))),
				((key % (BACK_STEPS + 1)) / BACK_STEPS) * finish.backlight,
			),
			thousandths(cellWide + lap),
			thousandths(cellTall + lap),
		),
	);
	const characters = inOrder(marks).map(([key, spots]) => {
		const [rest, swell] = [Math.floor(key / swells), key % swells];
		const [level, glyph] = [Math.floor(rest / all.length), rest % all.length];
		const grown =
			swells > 1 ? lerp(1 - finish.swell * 0.35, 1 + finish.swell * 0.6, swell / (swells - 1)) : 1;

		return markOf(
			characterMark(all[glyph], finish.isBold),
			spots,
			colorOf(level),
			thousandths(Math.max(size * grown, unit * 0.5)),
		);
	});
	const page = laid(sheet, `${finish.id}-paper`, [filled(boxPath(box), paperColor), ...behind]);
	const letters = laid(sheet, `${finish.id}-characters`, characters);
	const cut = sheetCut(sheet);

	return [page, letters].map((group) => ({ ...group, clips: [...(group.clips ?? []), ...cut] }));
};
