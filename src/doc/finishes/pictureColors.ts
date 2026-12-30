import { hexOfRgb, labOf, rgbOf, type TLab } from "#/lib/color";
import { clamp, invert, lerp, multiply, type TMatrix } from "#/lib/math";
import { distance3 } from "#/lib/vector3";

import type { IDrawGroup } from "../display/drawList";
import { countColors, mainColors } from "../pixels/paint/fromPicture";
import type { TColor } from "../pixels/paint/ramps";
import { colorsOf, newPixels } from "../pixels/schema";

import type { IFinishSheet } from "./finishParts";
import type { TFinish } from "./finishSchema";
import { lightOfPicture } from "./pictureLight";

/** The few colors a picture is drawn in anew, by the finishes that do that: pixels and a dither. */

const MOST_PLACES = 24_000;
/** A color this near one of the palette's is that one, with no dots of another in it. */
const IS_THAT = 0.012;
/** How far apart two places are, of 255, for an edge to run between them. */
export const AN_EDGE = 14;

type TToned = Pick<Extract<TFinish, { kind: "pixels" }>, "brightness" | "contrast" | "saturation">;
type TPaletted = TToned & Pick<Extract<TFinish, { kind: "pixels" }>, "palette" | "colorCount">;

/** A color of a picture, 0 to 255 each, and how many of its places have it. */
export interface IShade {
	color: TColor;
	count: number;
}

export const sizeOf = ({ box }: Pick<IFinishSheet, "box">) => ({
	width: Math.max(box.maxX - box.minX, 1),
	height: Math.max(box.maxY - box.minY, 1),
});

export const readAt = (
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

export const toned = (color: TColor, { brightness, contrast, saturation }: TToned): TColor => {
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

const coatsOf = ({ paper, ink }: IPrintedIn, count: number) => {
	const [from, to] = [rgbOf(paper), rgbOf(ink)];

	return Array.from(
		{ length: count },
		(_, i) => from.map((value, k) => Math.round(lerp(value, to[k], i / (count - 1)))) as unknown,
	) as TColor[];
};

export interface IPrintedIn {
	paper: string;
	ink: string;
}

export const paletteOf = (
	finish: TPaletted,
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
				toned(rgbOf(color), finish),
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

/**
 * For any color, the one of the palette that's nearest.
 * Remembered, since a picture asks for the same over and over.
 */
const mixerOf = (palette: TColor[], furthest: number, quietness: number) => {
	const labs = palette.map((color) => labOf(hexOfRgb(color)));
	const known = new Int32Array(1 << 18).fill(-1);
	const find = (lab: TLab) => {
		let near = 0;
		let least = Number.POSITIVE_INFINITY;

		for (let i = 0; i < labs.length; i++) {
			const gap = distance3(lab, labs[i]);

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
				// Two colors far apart make coarse dots, and two hues loud ones.
				// So near ones are taken where they do as well.
				const loud = (long * 0.08 + Math.hypot(way[1], way[2]) * 0.12) * quietness;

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
			known[key] = find(labOf(hexOfRgb([r, g, b])));
		}

		return known[key];
	};
};

/** The last palettes drawn in: the frames of a loop share one, and so does a slider that leaves it alone. */
const mixers = new Map<string, ReturnType<typeof mixerOf>>();
export const mixerFor = (palette: TColor[], furthest: number, quietness = 1) => {
	const key = `${furthest} ${quietness} ${palette.join(";")}`;
	const mixer = mixers.get(key) ?? mixerOf(palette, furthest, quietness);
	mixers.delete(key);
	mixers.set(key, mixer);

	if (mixers.size > 4) {
		mixers.delete([...mixers.keys()][0]);
	}

	return mixer;
};
