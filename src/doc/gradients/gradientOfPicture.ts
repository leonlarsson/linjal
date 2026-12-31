import { countColors, mainColors } from "#/doc/pixels/paint/fromPicture";
import { hexOfRgb, labOfRgb, type TLab } from "#/lib/color";
import { clamp, hundredths } from "#/lib/math";

import { fromDarkToLight } from "./gradientColors";
import { RAMP_LENGTH, rampPixels } from "./gradientRamp";
import { MOST_COLORS, type TGradient, type TGradientSpot } from "./gradientSchema";
import { unitsOf } from "./gradientUnits";

/** How many places across and down a picture's colors are gathered in. */
const ACROSS = 6;
const DOWN = 4;
/** How much a difference in place counts against one in color, when they're gathered. */
const PLACE_COUNTS = 0.32;
const ROUNDS = 8;

/** What's colorful counts for more, or many colors together come out as mud. */
const weightOf = ([, A, B]: TLab) => (0.02 + Math.hypot(A, B)) ** 1.3;

interface IPixels {
	data: Uint8ClampedArray;
	width: number;
	height: number;
}

/** The main colors of a picture, from the darkest to the lightest; none if it has only one. */
export const colorsOf = ({ data }: IPixels, most: number) => {
	const counted = countColors([data]).map(({ color: [r, g, b], count }) => ({
		color: [r, g, b] as const,
		count: count * weightOf(labOfRgb({ r, g, b, a: 1 })),
	}));
	const colors = mainColors(counted, most).map(hexOfRgb);

	return colors.length > 1 ? fromDarkToLight(colors) : null;
};

const gapOf = (one: readonly number[], other: readonly number[]) =>
	one.reduce((sum, value, i) => sum + (value - other[i]) ** 2, 0);

const nearestOf = (one: readonly number[], all: readonly (readonly number[])[]) => {
	let best = 0;
	let least = Number.POSITIVE_INFINITY;

	for (let i = 0; i < all.length; i++) {
		const gap = gapOf(one, all[i]);

		if (gap < least) {
			least = gap;
			best = i;
		}
	}

	return best;
};

/** A picture as so many patches of one color: how light it is, its color, where, and how much of the whole. */
const patchesOf = ({ data, width, height }: IPixels) => {
	const pixels = Array.from({ length: width * height }, (_, i) => {
		const [r, g, b] = data.subarray(i * 4, i * 4 + 3);
		const lab: TLab = labOfRgb({ r, g, b, a: 1 });

		return [
			...lab,
			(((i % width) + 0.5) / width) * PLACE_COUNTS,
			((Math.floor(i / width) + 0.5) / height) * PLACE_COUNTS,
		];
	});
	let middles = Array.from({ length: ACROSS * DOWN }, (_, i) => {
		const x = Math.floor((((i % ACROSS) + 0.5) / ACROSS) * width);
		const y = Math.floor(((Math.floor(i / ACROSS) + 0.5) / DOWN) * height);

		return pixels[y * width + x];
	});
	let counts: number[] = [];

	for (let round = 0; round < ROUNDS; round++) {
		const sums = middles.map(() => [0, 0, 0, 0, 0]);
		const weights = middles.map(() => 0);
		counts = middles.map(() => 0);

		for (const pixel of pixels) {
			const nearest = nearestOf(pixel, middles);
			const [L, A, B, x, y] = pixel;
			const weight = weightOf([L, A, B]);
			const sum = sums[nearest];
			counts[nearest]++;
			weights[nearest] += weight;
			sum[0] += L * weight;
			sum[1] += A * weight;
			sum[2] += B * weight;
			sum[3] += x;
			sum[4] += y;
		}

		middles = middles.map((middle, i) =>
			counts[i] > 0
				? sums[i].map((sum, part) => sum / (part < 3 ? weights[i] : counts[i]))
				: middle,
		);
	}

	return middles
		.map(([L, A, B, x, y], i) => ({
			lab: [L, A, B] as TLab,
			x: x / PLACE_COUNTS,
			y: y / PLACE_COUNTS,
			share: counts[i] / pixels.length,
		}))
		.filter(({ share }) => share > 0);
};

/** A mesh with a picture's colors about where they are in it, whatever shape the picture has. */
export const meshOf = (
	pixels: IPixels,
	{ width, height, blend }: Pick<TGradient, "width" | "height" | "blend">,
): Pick<TGradient, "colors" | "spots"> | null => {
	const colors = colorsOf(pixels, MOST_COLORS);

	if (!colors) {
		return null;
	}

	const ramp = rampPixels({ colors, blend });
	const tones = Array.from({ length: RAMP_LENGTH }, (_, i) => {
		const [r, g, b] = ramp.subarray(i * 4, i * 4 + 3);

		return labOfRgb({ r, g, b, a: 1 });
	});
	const unit = unitsOf(width, height);
	const [wide, high] = [width / unit, height / unit];

	return {
		colors,
		spots: patchesOf(pixels).map(
			({ lab, x, y, share }, i): TGradientSpot => ({
				id: `s${i + 1}`,
				x: hundredths((x - 0.5) * wide),
				y: hundredths((0.5 - y) * high),
				tone: hundredths(nearestOf(lab, tones) / (RAMP_LENGTH - 1)),
				reach: hundredths(clamp(1.25 * Math.sqrt((share * wide * high) / Math.PI), 0.12, 1.4)),
			}),
		),
	};
};
