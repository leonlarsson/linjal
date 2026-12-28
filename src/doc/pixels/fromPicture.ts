import { type IRgba, labOfRgb } from "#/lib/color";

import { ditherAt } from "./field";
import { type IPaint, newPaint } from "./paint";
import { SHADES, type TColor } from "./ramps";
import type { TOwnColor } from "./schema";

/**
 * A picture made into paint: each pixel is the color most of its place has, never a mix of two, so an
 * outline stays an outline. Where a color lies between two there are, a grid of dots can say so.
 */

/** How many places across and down in a pixel are looked at. */
export const LOOKS_IN_PIXEL = 4;

type TLab = readonly [number, number, number];

const gapOf = (one: TLab, other: TLab) =>
	(one[0] - other[0]) ** 2 + (one[1] - other[1]) ** 2 + (one[2] - other[2]) ** 2;

const labOfColor = ([r, g, b]: TColor): TLab => labOfRgb({ r, g, b, a: 1 } satisfies IRgba);

const nearestTo = (lab: TLab, labs: readonly TLab[]) => {
	let best = 0;
	let least = Number.POSITIVE_INFINITY;

	for (let i = 0; i < labs.length; i++) {
		const gap = gapOf(lab, labs[i]);

		if (gap < least) {
			least = gap;
			best = i;
		}
	}

	return best;
};

/** Which of some colors is the nearest to one, to the eye; remembered, since a picture asks it over and over. */
export const matcherOf = (colors: readonly TColor[]) => {
	const labs = colors.map(labOfColor);
	const known = new Int16Array(1 << 18).fill(-1);

	return {
		labs,
		indexOf: (r: number, g: number, b: number) => {
			const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);

			if (known[key] < 0) {
				known[key] = nearestTo(labOfColor([r, g, b]), labs);
			}

			return known[key];
		},
	};
};
export type TMatcher = ReturnType<typeof matcherOf>;

/** How far the grid of dots moves a color at its strongest: about the way from one shade to the next. */
const DITHER_REACH = 0.13;

/**
 * Red, green, blue and how solid, drawn `LOOKS_IN_PIXEL` times as large both ways as the paint that's
 * made. The matcher's colors are counted as paint does, `SHADES` to a color, from the first of `from`.
 */
export const paintFromPicture = (
	data: Uint8ClampedArray,
	{ width, height }: { width: number; height: number },
	matcher: TMatcher,
	{ dither, from }: { dither: number; from: number },
): IPaint => {
	const paint = newPaint(width, height);
	const across = width * LOOKS_IN_PIXEL;
	const count = new Uint16Array(matcher.labs.length);
	const found: number[] = [];
	const inPixel = new Int16Array(LOOKS_IN_PIXEL ** 2);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			let solid = 0;
			found.length = 0;

			for (let i = 0; i < inPixel.length; i++) {
				const at =
					((y * LOOKS_IN_PIXEL + Math.floor(i / LOOKS_IN_PIXEL)) * across +
						x * LOOKS_IN_PIXEL +
						(i % LOOKS_IN_PIXEL)) *
					4;
				inPixel[i] = -1;

				if (data[at + 3] >= 128) {
					solid += 1;
					const color = matcher.indexOf(data[at], data[at + 1], data[at + 2]);
					inPixel[i] = color;

					if (count[color] === 0) {
						found.push(color);
					}

					count[color] += 1;
				}
			}

			let color = -1;

			for (const one of found) {
				color = color < 0 || count[one] > count[color] ? one : color;
			}

			for (const one of found) {
				count[one] = 0;
			}

			if (solid * 2 < inPixel.length || color < 0) {
				continue;
			}

			if (dither > 0) {
				// What the ones that won really are, on average, and from there up or down by the grid.
				let [r, g, b, alike] = [0, 0, 0, 0];

				for (let i = 0; i < inPixel.length; i++) {
					if (inPixel[i] === color) {
						const at =
							((y * LOOKS_IN_PIXEL + Math.floor(i / LOOKS_IN_PIXEL)) * across +
								x * LOOKS_IN_PIXEL +
								(i % LOOKS_IN_PIXEL)) *
							4;
						r += data[at];
						g += data[at + 1];
						b += data[at + 2];
						alike += 1;
					}
				}

				const [l, a, u] = labOfColor([r / alike, g / alike, b / alike]);
				const moved = l + (ditherAt(x, y) - 0.5) * DITHER_REACH * dither;

				// One that's there to the digit is meant: a flat color stays flat.
				if (gapOf([l, a, u], matcher.labs[color]) > 0.00002) {
					color = nearestTo([moved, a, u], matcher.labs);
				}
			}

			const at = y * width + x;
			paint.of[at] = from + Math.floor(color / SHADES);
			paint.shade[at] = (color % SHADES) * 8;
			paint.isFixed[at] = 1;
		}
	}

	return paint;
};

/** How much of each color there is in some pictures, rounded a little so nearly the same count as one. */
export const countColors = (pictures: readonly Uint8ClampedArray[]) => {
	const counts = new Map<number, { sum: [number, number, number]; count: number }>();

	for (const data of pictures) {
		for (let at = 0; at < data.length; at += 4) {
			if (data[at + 3] < 128) {
				continue;
			}

			const key = ((data[at] >> 3) << 10) | ((data[at + 1] >> 3) << 5) | (data[at + 2] >> 3);
			let one = counts.get(key);

			if (!one) {
				one = { sum: [0, 0, 0], count: 0 };
				counts.set(key, one);
			}

			one.sum[0] += data[at];
			one.sum[1] += data[at + 1];
			one.sum[2] += data[at + 2];
			one.count += 1;
		}
	}

	return [...counts.values()].map(({ sum, count }) => ({
		color: sum.map((all) => Math.round(all / count)) as unknown as TColor,
		count,
	}));
};

/**
 * So many colors that stand for all of a picture's: the most of it first, then each time the one the
 * others are the furthest from, moved to the middle of what falls to each of them. A small bright thing
 * keeps its color, since how far off it is counts for more than how much of it there is.
 */
export const mainColors = (counted: ReturnType<typeof countColors>, most: number): TColor[] => {
	const all = counted.map(({ color, count }) => ({ color, count, lab: labOfColor(color) }));

	if (all.length <= most) {
		return all.map(({ color }) => color);
	}

	const weightOf = (count: number) => Math.sqrt(count);
	const first = all.reduce((best, one) => (one.count > best.count ? one : best));
	const middles: TLab[] = [first.lab];
	const gaps = all.map(({ lab }) => gapOf(lab, first.lab));

	while (middles.length < most) {
		let next = 0;

		for (let i = 1; i < all.length; i++) {
			if (gaps[i] * weightOf(all[i].count) > gaps[next] * weightOf(all[next].count)) {
				next = i;
			}
		}

		middles.push(all[next].lab);
		all.forEach(({ lab }, i) => {
			gaps[i] = Math.min(gaps[i], gapOf(lab, all[next].lab));
		});
	}

	let colors: TColor[] = [];

	for (let round = 0; round < 8; round++) {
		const sums = middles.map(() => ({ lab: [0, 0, 0], color: [0, 0, 0], weight: 0, most: 0 }));

		for (const { lab, color, count } of all) {
			const sum = sums[nearestTo(lab, middles)];
			const weight = weightOf(count);
			sum.weight += weight;

			for (let i = 0; i < 3; i++) {
				sum.lab[i] += lab[i] * weight;
			}

			// The color itself is one that's there, so a flat one comes out to the digit.
			if (count > sum.most) {
				sum.most = count;
				sum.color = [...color];
			}
		}

		sums.forEach(({ lab, weight }, i) => {
			if (weight > 0) {
				middles[i] = [lab[0] / weight, lab[1] / weight, lab[2] / weight];
			}
		});
		colors = sums.filter(({ weight }) => weight > 0).map(({ color }) => color as unknown as TColor);
	}

	return colors;
};

const hexOf = (color: TColor) =>
	`#${color.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

/** Grays, then the colors by their hue, each row from dark to light, as a picture keeps its own. */
export const ownColorsOf = (colors: readonly TColor[], idOf: () => string): TOwnColor[] => {
	const placed = colors
		.map((color) => {
			const [light, a, b] = labOfColor(color);

			return { color, light, hue: Math.hypot(a, b) < 0.03 ? -10 : Math.atan2(b, a) };
		})
		.sort((one, other) => one.hue - other.hue || one.light - other.light);
	const rows = Array.from({ length: Math.ceil(placed.length / SHADES) }, (_, i) =>
		placed.slice(i * SHADES, (i + 1) * SHADES).sort((one, other) => one.light - other.light),
	);

	return rows.map((row, i) => ({
		id: idOf(),
		name: `Color ${i + 1}`,
		// As many as a color has: the lightest again where there are too few.
		shades: Array.from({ length: SHADES }, (_, at) =>
			hexOf((row[at] ?? row.at(-1) ?? { color: [0, 0, 0] }).color as TColor),
		),
	}));
};
