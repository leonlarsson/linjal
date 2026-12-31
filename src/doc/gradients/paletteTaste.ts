import type { TLab } from "#/lib/color";
import { clamp, turnBetween } from "#/lib/math";
import { type ILch, lchOfLab } from "#/lib/oklch";

/** Eased from 0 to 1 while a value goes from one to the other. */
export const easedBetween = (from: number, to: number, value: number) => {
	const share = clamp((value - from) / (to - from), 0, 1);

	return share * share * (3 - 2 * share);
};

/** How much a hue lies within so many degrees of another, eased off at the edge. */
const liesNear = (hue: number, middle: number, wide: number, ease: number) =>
	1 - easedBetween(wide - ease, wide, Math.abs(turnBetween(middle, hue)));

/** Dark yellow is brown or olive, which is what a gradient goes muddy with. */
export const mudIn = ({ light, chroma, hue }: ILch) =>
	light < 0.2 || light > 0.8
		? 0
		: liesNear(hue, 81, 43, 20) *
			easedBetween(0.2, 0.36, light) *
			(1 - easedBetween(0.55, 0.76, light)) *
			easedBetween(0.02, 0.06, chroma);

/** Past this a stronger one is only louder. */
const ENOUGH_CHROMA = 0.17;

const grayIn = ({ light, chroma }: ILch) =>
	chroma > 0.09
		? 0
		: (1 - easedBetween(0.03, 0.09, chroma)) *
			easedBetween(0.25, 0.4, light) *
			(1 - easedBetween(0.8, 0.9, light));

/** How far one color is from another to the eye. */
export const stepBetween = (one: TLab, other: TLab) =>
	Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);

/**
 * How good a palette looks, given as evenly spaced colors from dark to light: over 1 is good.
 * Rich color and cool shade are good; mud, gray, red beside green, a rainbow and a hard edge are not.
 */
export const tasteOf = (labs: TLab[], ownMud = 0) => {
	let [mud, gray, red, green, chroma, travel, farthest, way] = [0, 0, 0, 0, 0, 0, 0, 0];
	let lastHue: number | null = null;
	let [shade, light] = [0, 0];
	const count = labs.length;
	const [shadeAt, lightAt] = [Math.round(count * 0.22), Math.round(count * 0.84)];

	for (let i = 0; i < count; i++) {
		const one = lchOfLab(labs[i]);
		const seen = easedBetween(0.05, 0.1, one.chroma) * easedBetween(0.2, 0.35, one.light);
		mud += mudIn(one);
		gray += grayIn(one);
		red += seen * liesNear(one.hue, 28, 32, 15);
		green += seen * liesNear(one.hue, 148, 36, 18);
		chroma += Math.min(one.chroma, ENOUGH_CHROMA);

		if (one.chroma > 0.04) {
			travel +=
				lastHue === null
					? 0
					: Math.abs(turnBetween(lastHue, one.hue)) * Math.min(one.chroma / 0.12, 1);
			lastHue = one.hue;
		}

		if (i === shadeAt) {
			shade = liesNear(one.hue, 300, 100, 60);
		}

		if (i === lightAt) {
			light = liesNear(one.hue, 70, 30, 50) * easedBetween(0.02, 0.05, one.chroma);
		}

		if (i > 0) {
			const step = stepBetween(labs[i], labs[i - 1]);
			farthest = Math.max(farthest, step);
			way += step;
		}
	}

	return (
		1 +
		(1.6 * chroma - 3.2 * (1 - ownMud) * mud - 2.2 * gray - 3.2 * Math.min(red, green)) / count -
		0.5 * easedBetween(170, 330, travel) -
		0.12 * Math.max((farthest * (count - 1)) / way - 1.8, 0) +
		0.12 * shade +
		0.1 * light
	);
};

/** How unlike two palettes are, color by color. */
export const distanceBetween = (one: TLab[], other: TLab[]) => {
	let sum = 0;

	for (let i = 0; i < one.length; i++) {
		const [light, a, b] = one[i];
		const [otherLight, otherA, otherB] = other[i];
		sum += Math.sqrt(0.5 * (light - otherLight) ** 2 + (a - otherA) ** 2 + (b - otherB) ** 2);
	}

	return sum / one.length;
};

/** Hues by where they end, each by what it's called where it's dark, where it's strong and where it's pale. */
const HUES: [number, string, string, string][] = [
	[12, "berry", "rose", "blush"],
	[32, "wine", "red", "blush"],
	[50, "rust", "coral", "peach"],
	[76, "brown", "orange", "peach"],
	[104, "bronze", "gold", "cream"],
	[125, "olive", "yellow", "lemon"],
	[143, "moss", "lime", "lime"],
	[172, "forest", "green", "mint"],
	[213, "pine", "teal", "aqua"],
	[246, "petrol", "sky", "ice"],
	[274, "navy", "blue", "ice"],
	[292, "indigo", "indigo", "lilac"],
	[316, "purple", "violet", "lilac"],
	[345, "plum", "magenta", "pink"],
	[360, "berry", "pink", "blush"],
];

const wordOf = ({ light, chroma, hue }: ILch) => {
	if (light < 0.13) {
		return "black";
	}

	if (chroma < 0.02) {
		return light > 0.93 ? "white" : "gray";
	}

	const [, dark, strong, pale] = HUES.find(([end]) => hue < end) ?? HUES[0];
	const isDark = light < (strong === "yellow" ? 0.68 : 0.42);

	return isDark ? dark : light > 0.84 && chroma < 0.13 ? pale : strong;
};

/** A palette in three words at most: its shade, its middle and its light. */
export const wordsOfPalette = (labs: TLab[]) => {
	const words = [0.2, 0.52, 0.84]
		.map((at) => wordOf(lchOfLab(labs[Math.round(at * (labs.length - 1))])))
		.filter((word, i, all) => word !== all[i - 1])
		.join(", ");

	return words[0].toUpperCase() + words.slice(1);
};
