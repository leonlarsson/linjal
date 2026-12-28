import { hsvToRgb, mixColors, toHex } from "#/lib/color";
import { seededRandom } from "#/lib/math";

import { patternKindOf } from "./kinds/kinds";
import { type IColorSet, type TPatternKind } from "./kinds/kindTypes";
import type { TPattern } from "./patternSchema";
import { NO_LAND_COLORS } from "./pixelLand/pixelLook";
import { threadsOn } from "./sashiko/cloth";

/** The change that gives a pattern a set's colors, all of them; without a set, colors alone. */
export const colorSetPatch = (
	{ kind, pixelLand }: Pick<TPattern, "kind" | "pixelLand">,
	{ colors, landColors }: Pick<IColorSet, "colors" | "landColors">,
) => ({
	colors: colorsFor(kind, colors),
	colorShares: [],
	pixelLand: { ...pixelLand, ...NO_LAND_COLORS, ...landColors },
});

/** Sets of two to six colours that go together, dark first: what a random pattern is coloured from. */
export const PATTERN_COLOR_SETS: IColorSet[] = [
	{ name: "Dusk", colors: ["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"] },
	{ name: "Deep sea", colors: ["#04162e", "#0b4f8a", "#19b3c4", "#b8f5e0"] },
	{ name: "Ember", colors: ["#1f0a0a", "#8a1c1c", "#f25c1f", "#ffd36b"] },
	{ name: "Forest", colors: ["#0b1f17", "#1f6b47", "#7fc96b", "#f2f0c4"] },
	{ name: "Candy", colors: ["#2b1055", "#d53f8c", "#ff9ec4", "#fff1b8"] },
	{ name: "Ice", colors: ["#0a1128", "#274690", "#8fb8ed", "#f1f7ff"] },
	{ name: "Neon", colors: ["#0a0a14", "#00e5ff", "#ff2bd6", "#f9f871"] },
	{ name: "Clay", colors: ["#2d1e17", "#a4553b", "#e0a76f", "#f6e7cf"] },
	{ name: "Ink", colors: ["#101014", "#3a3a46", "#9a9aa8", "#f2f2f5"] },
	{ name: "Orchard", colors: ["#1b2a1f", "#d1495b", "#edae49", "#66a182"] },
	{ name: "Plum", colors: ["#1a0b2e", "#5b2a86", "#c964cf", "#ffd6f5"] },
	{ name: "Paper", colors: ["#f4efe6", "#d9cbb3", "#8c7b6b", "#2e2a26"] },
	{ name: "Primary", colors: ["#f2ead8", "#1f4e9c", "#e0412b", "#f2b705"] },
	{ name: "Sunset", colors: ["#2a0f3d", "#9b2f6f", "#f0745a", "#ffd8a8"] },
	{ name: "Print", colors: ["#fbf6ec", "#ff6f91", "#3d5afe", "#ffd166"] },
	{ name: "Rust Belt", colors: ["#190612", "#db0608", "#f5c509", "#2ae77d", "#10578a"] },
	{ name: "Game Show", colors: ["#141518", "#b01a33", "#d21f3c", "#e5e6e8"] },
];

/** Colors as a kind takes them, which is as they come but where their places mean something. */
export const colorsFor = (id: TPatternKind, colors: string[]) =>
	patternKindOf(id).takesColors?.(colors) ?? colors;

/** The sets any kind takes, as this one does. */
export const colorSetsFor = (id: TPatternKind): IColorSet[] =>
	PATTERN_COLOR_SETS.map((set) => ({ ...set, colors: colorsFor(id, set.colors) }));

/**
 * Four colours made up from a seed that go together, dark first: one hue for the dark base,
 * and from there round the wheel by even steps (a near neighbour, or far across) while each
 * is lighter than the last and the last is pale.
 */
export const randomColors = (seed: number): string[] => {
	const random = seededRandom(seed * 40503 + 7);
	const hue = random() * 360;
	// Small steps keep to one family of colour; a large one reaches across the wheel.
	const step =
		(random() < 0.6 ? 20 + random() * 35 : 70 + random() * 60) * (random() < 0.5 ? 1 : -1);
	const looks = [
		{ s: 0.7 + random() * 0.25, v: 0.16 + random() * 0.12 },
		{ s: 0.7 + random() * 0.25, v: 0.55 + random() * 0.25 },
		{ s: 0.6 + random() * 0.35, v: 0.9 + random() * 0.1 },
		{ s: 0.15 + random() * 0.3, v: 0.96 + random() * 0.04 },
	];

	return looks.map(({ s, v }, index) =>
		toHex(hsvToRgb({ h: (((hue + step * index) % 360) + 360) % 360, s, v })),
	);
};

/** Whether there are colours enough for `colorOffset` to turn through; most kinds' backdrops don't. */
export const canTurnColors = ({ kind, colors }: Pick<TPattern, "kind" | "colors">) => {
	const { family, turnsOwnColors, keepsBackdrop } = patternKindOf(kind);

	if (kind === "sashiko") {
		// Its cloth stays as it is, and only what reads on it is thread.
		return threadsOn(colors, 0).length > 1;
	}

	const turnsAll = family === "mesh" || (turnsOwnColors && !keepsBackdrop);

	return colors.length - (turnsAll ? 0 : 1) > 1;
};

/**
 * A pattern's colours turned by `colorOffset`, each part of the way to the next one's: a whole
 * turn through them is 1, and each blends into its neighbour on the way, so cycling is smooth.
 * A tiling's every colour turns; elsewhere the first, the backdrop, stays as it is. A kind that
 * turns its own (`turnsOwnColors`) is given them as they are.
 */
export const turnedColors = (
	options: Pick<TPattern, "kind" | "colors" | "colorOffset">,
): string[] => {
	const { colors, colorOffset } = options;
	const { family, turnsOwnColors } = patternKindOf(options.kind);
	const keepsBackdrop = family !== "mesh";
	const turning = keepsBackdrop ? colors.slice(1) : colors;

	if (colorOffset === 0 || turnsOwnColors || !canTurnColors(options)) {
		return colors;
	}

	const count = turning.length;
	const steps = (((colorOffset % 1) + 1) % 1) * count;
	const whole = Math.floor(steps);
	const part = steps - whole;
	const turned = turning.map((_, i) =>
		mixColors(turning[(i + whole) % count], turning[(i + whole + 1) % count], part),
	);

	return keepsBackdrop ? [colors[0], ...turned] : turned;
};
