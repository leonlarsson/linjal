import { mixColors, parseColor } from "#/lib/color";
import { clamp, TAU } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import { type TPattern } from "../patternSchema";

/**
 * What the pattern generator's kinds are built from.
 * No kind lives here.
 * `doc/patterns/index.ts` lists them.
 */

/** Each colour's share of a pattern, adding up to 1: alike unless `colorShares` says. */
export const sharesOf = ({ colors, colorShares }: Pick<TPattern, "colors" | "colorShares">) => {
	const raw = colors.map((_, i) => Math.max(colorShares[i] ?? 1, 0));
	const whole = raw.reduce((sum, one) => sum + one, 0);

	return whole > 0 ? raw.map((one) => one / whole) : colors.map(() => 1 / colors.length);
};

/** A number from 0 to 1 for a place, the same every time. */
export const throwAt = (x: number, y: number, seed: number) => {
	let h = Math.imul(x + 0x9e37, 0x85ebca6b) ^ Math.imul(y + 0x79b9, 0xc2b2ae35) ^ seed;
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
	h = Math.imul(h ^ (h >>> 12), 0x297a2d39);

	return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/**
 * Which throw one of a list has.
 * Its own by its id, so taking another away or putting them in another order leaves it as it was.
 * The ids the panel gives (`c1`, `c2`) count from 0.
 */
export const throwOfId = (id: string) => {
	const counted = /^[a-z]([1-9]\d{0,2})$/.exec(id);

	return counted ? Number(counted[1]) - 1 : (seedOfText(id, 997) ?? 0) + 1000;
};

/** Which colour band `k` takes, for bands that take the colours in turn (`k` may be below 0). */
export const bandColorOf = (k: number, colorCount: number) =>
	((k % colorCount) + colorCount) % colorCount;

/** Where band `k` starts, for bands that take the colours in turn, each as wide as its colour's share. */
export const bandStartsOf = (shares: number[], width: number) => {
	const turnWidth = width * shares.length;
	const starts = shares.reduce(
		(list, share) => [...list, (list.at(-1) ?? 0) + share * turnWidth],
		[0],
	);

	return (k: number) => {
		const turn = Math.floor(k / shares.length);

		return turn * turnWidth + starts[k - turn * shares.length];
	};
};

/** The angles `rays` rays round a middle start at, each as wide as its colour's share. */
export const rayTurnsOf = (rays: number, shares: number[], random: () => number, stray: number) => {
	const widths = Array.from({ length: rays }, (_, i) => shares[i % shares.length]);
	const whole = widths.reduce((sum, one) => sum + one, 0) || 1;
	let at = 0;

	return widths.map((width, i) => {
		const start = at;
		at += (width / whole) * TAU;
		const room = Math.min(width, widths[(i + rays - 1) % rays]) / whole;

		return start + (random() - 0.5) * room * TAU * 0.8 * stray;
	});
};

/** How hard two colors are to tell apart side by side: 1 for as good as one color, 0 for two. */
export const alikeness = (one: string, other: string) => {
	const [a, b] = [parseColor(one), parseColor(other)];
	const apart = Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
	const t = clamp((apart - 50) / 20, 0, 1);

	return 1 - t * t * (3 - 2 * t);
};

/** The colour a share of the way along the colours, from the first at 0 to the last at 1. */
export const rampOf = (colors: string[], share: number) => {
	if (colors.length === 1) {
		return colors[0];
	}

	const at = Math.min(Math.max(share, 0), 1) * (colors.length - 1);
	const from = Math.min(Math.floor(at), colors.length - 2);

	return mixColors(colors[from], colors[from + 1], at - from);
};

/** The colours marks are drawn in: all but the first, which is the ground they lie on. */
export const markColorsOf = (colors: string[]) => (colors.length > 1 ? colors.slice(1) : colors);
