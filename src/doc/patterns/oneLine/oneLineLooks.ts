import { OneLineCompanionSchema, OneLineFocusSchema } from "#/doc/patterns/oneLine/oneLineSchema";
import { lightnessOf } from "#/lib/color";

import type { TPatternOptions } from "../shared/parts";

/**
 * What a random One line looks like. Its settings thrown each by itself would fight one another
 * (a pulse needs a dark ground, a shape a fine line), so a throw takes one of a few looks that
 * hold together, and moves about within it.
 */

type TSettings = Omit<TPatternOptions, "box">;
type TOneLine = TSettings["oneLine"];

/** The colors made for it, the ground first. */
export const ONE_LINE_COLORS = [
	{ name: "Spectrum", colors: ["#101014", "#ff4b5c", "#ffb22e", "#35d99a", "#2aa5ff", "#9a5cff"] },
	{ name: "Filament", colors: ["#0b0d12", "#ffb52e"] },
	{ name: "Ink pen", colors: ["#f4efe4", "#161412"] },
	{ name: "Signal red", colors: ["#f6f1e7", "#e4322b"] },
	{ name: "Tube", colors: ["#07080d", "#19e3ff", "#7a5cff", "#ff3d9a"] },
	{ name: "Moonlit", colors: ["#0b1020", "#34508f", "#fff3c4"] },
	{ name: "Drafting", colors: ["#12357d", "#e9f2ff"] },
	{ name: "Coals", colors: ["#170b0c", "#7a1f1c", "#ff5a1f", "#ffd694"] },
	{ name: "Riso", colors: ["#f3c64e", "#1f4e9c", "#e0412b"] },
	{ name: "Seafoam", colors: ["#eef3ea", "#0b4f48", "#2bb39a"] },
];

/** The ground and the colors that stand out from it: a line can't be read in one that doesn't. */
const readable = ([ground, ...marks]: string[], least: number) => {
	const found = marks.filter((mark) => Math.abs(lightnessOf(mark) - lightnessOf(ground)) > least);

	return [
		ground,
		...(found.length > 0 ? found : [lightnessOf(ground) > 0.6 ? "#161412" : "#f4efe4"]),
	];
};

interface IThrow {
	/** The settings as thrown for any kind, whose seed, twistiness and so on stay. */
	settings: TSettings;
	/** A number in a range, to the hundredth. */
	between: (low: number, high: number) => number;
	pick: <T>(from: readonly T[]) => T;
	/** Colors of its own sets that suit, or those thrown for any kind when they do. */
	colorsOf: (suits: (colors: string[]) => boolean, least?: number) => string[];
}

type TLook = (
	thrown: IThrow,
) => Partial<Omit<TSettings, "oneLine">> & { oneLine: Partial<TOneLine> };

const isDark = ([ground]: string[]) => lightnessOf(ground) < 0.35;
const hasRun = (colors: string[]) => colors.length > 3;
const EVERY_STYLE = ["folded", "wander", "switchback", "keys", "spiral"] as const;

/** What a thrown shape and a thrown line beside it start from. */
const FOCUS = OneLineFocusSchema.parse({ id: "f1" });
const COMPANION = OneLineCompanionSchema.parse({ id: "c1" });

/** Colors from one end to the other, or in bands. */
const run: TLook = ({ settings, between, pick, colorsOf }) => {
	const colors = colorsOf(hasRun);
	const isLit = isDark(colors) && between(0, 1) < 0.45;

	return {
		size: Math.round(between(24, 64)),
		variant: pick(EVERY_STYLE),
		colors,
		oneLine: {
			thickness: between(0.34, 0.78),
			roundness: pick([0, 0.5, 0.5, 0.5, 0.8]),
			coloring: pick(["length", "length", "length", "place", "bands"] as const),
			colorRuns: pick([1, 1, 2, 3]),
			glows: [{ ...settings.oneLine.glows[0], strength: isLit ? between(0.4, 0.9) : 0 }],
		},
	};
};

/** A shape drawn by nothing but how fine the line runs. */
const shape: TLook = ({ between, pick, colorsOf }) => {
	const isInk = between(0, 1) < 0.4;
	const form = pick(
		isInk
			? (["heart", "star", "ball", "ball"] as const)
			: (["heart", "star", "moon", "ball", "ball", "ring", "disc", "hills"] as const),
	);

	return {
		size: Math.round(isInk ? between(22, 30) : between(26, 38)),
		variant: pick(["folded", "folded", "wander", "switchback"] as const),
		stray: between(0.2, 0.8),
		colors: isInk ? colorsOf((colors) => colors.length === 2) : colorsOf((c) => c.length > 2, 0.12),
		oneLine: {
			thickness: isInk ? between(0.55, 0.7) : between(0.42, 0.62),
			coloring: "focus",
			evenWidth: isInk ? 1 : 0,
			focuses: [
				{
					...FOCUS,
					swell: 0,
					shape: form,
					detail: 2,
					size: form === "hills" ? between(0.5, 0.9) : between(0.72, 0.94),
					softness: form === "ball" ? 0 : pick([0, 0, 0.3]),
				},
			],
		},
	};
};

/** Even rows that bulge or draw together: the eye sees a form where there's only a line. */
const lens: TLook = ({ between, pick, colorsOf }) => {
	return {
		size: Math.round(between(18, 32)),
		variant: pick(["switchback", "switchback", "keys", "spiral"] as const),
		stray: 0,
		count: Math.round(between(1, 4)),
		colors: colorsOf((colors) => colors.length === 2),
		oneLine: {
			thickness: between(0.44, 0.56),
			roundness: pick([0.5, 0.9]),
			runsDown: between(0, 1) < 0.35,
			zigzag: 0,
			focuses: [
				{
					...FOCUS,
					swell: 0,
					shape: "disc",
					detail: 0,
					pull: pick([-1, 1]) * between(0.4, 0.8),
					size: between(0.8, 1.2),
					x: between(0.3, 0.7),
					y: between(0.35, 0.65),
				},
			],
		},
	};
};

/** Light running along it in the dark. */
const pulses: TLook = ({ settings, between, pick, colorsOf }) => ({
	size: Math.round(between(28, 60)),
	variant: pick(EVERY_STYLE),
	colors: colorsOf(isDark),
	oneLine: {
		thickness: between(0.26, 0.5),
		pulses: [
			{
				...settings.oneLine.pulses[0],
				strength: between(0.75, 1),
				count: Math.round(between(3, 9)),
				length: between(0.3, 0.7),
			},
		],
		glows: [{ ...settings.oneLine.glows[0], strength: between(0.6, 1.1) }],
	},
});

/** A second line that keeps it company. */
const paired: TLook = ({ between, pick, colorsOf }) => {
	const style = pick(["inline", "inline", "casing", "shadow"] as const);

	return {
		size: Math.round(between(34, 72)),
		variant: pick(EVERY_STYLE),
		colors: colorsOf((colors) => colors.length > 2),
		oneLine: {
			thickness: style === "casing" ? between(0.3, 0.45) : between(0.55, 0.78),
			coloring: pick(["length", "bands"] as const),
			colorRuns: pick([1, 2, 4]),
			companions: [
				{
					...COMPANION,
					style,
					width: style === "inline" ? between(0.14, 0.4) : between(0.4, 0.7),
					strength: style === "casing" ? 0.35 : 1,
				},
			],
		},
	};
};

/** A ball as an engraver cuts one, in a line that thickens where it's dark. */
const engraved: TLook = ({ between, pick, colorsOf }) => {
	return {
		size: Math.round(between(13, 18)),
		variant: pick(["spiral", "switchback"] as const),
		stray: 0,
		colors: colorsOf((colors) => colors.length === 2),
		oneLine: {
			thickness: between(0.2, 0.3),
			roundness: 1,
			focuses: [
				{ ...FOCUS, shape: "ball", detail: 0, swell: between(0.8, 1), size: between(0.72, 0.92) },
			],
		},
	};
};

/** A line that thins and thickens like one drawn with a brush. */
const brushed: TLook = ({ settings, between, pick, colorsOf }) => ({
	size: Math.round(between(26, 56)),
	variant: pick(["folded", "wander", "switchback", "spiral"] as const),
	colors: colorsOf(() => true),
	oneLine: {
		thickness: between(0.62, 0.86),
		swells: [
			{
				...settings.oneLine.swells[0],
				strength: between(0.55, 0.9),
				spacing: Math.round(between(6, 26)),
			},
		],
	},
});

/** Drawn with a broad pen, all but level or upright: thick one way, a hairline the other. */
const penned: TLook = ({ between, pick, colorsOf }) => {
	const variant = pick(EVERY_STYLE);

	return {
		size: Math.round(between(24, 46)),
		variant,
		angle: pick([0, 90]) + Math.round(between(-12, 12)),
		colors: colorsOf(() => true),
		oneLine: {
			thickness: between(0.5, 0.62),
			roundness: variant === "spiral" ? 1 : pick([0.5, 0.5, 0.8]),
			nib: between(0.65, 0.95),
		},
	};
};

/** The whole of it swaying like cloth. */
const cloth: TLook = ({ settings, between, pick, colorsOf }) => ({
	size: Math.round(between(22, 44)),
	variant: pick(["folded", "switchback", "switchback", "keys", "spiral"] as const),
	stray: pick([0, 0, 0.3]),
	colors: colorsOf(() => true),
	oneLine: {
		thickness: between(0.42, 0.66),
		roundness: pick([0.5, 0.8]),
		sways: [
			{ ...settings.oneLine.sways[0], strength: between(0.25, 0.6), scale: between(0.3, 0.6) },
		],
	},
});

/** Each look as often as it comes: what's surest to please, oftener. */
const LOOKS: TLook[] = [
	...[run, run, run, run, run],
	...[shape, shape, shape, shape],
	...[lens, lens, pulses, pulses, paired, paired, brushed, brushed],
	...[penned, penned, engraved, cloth],
];

/** A random pattern's settings made a One line that holds together. */
export const withOneLineLook = <T extends TSettings>(settings: T, random: () => number): T => {
	const between = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 100) / 100;
	const pick = <U>(from: readonly U[]) => from[Math.floor(random() * from.length)];
	const colorsOf: IThrow["colorsOf"] = (suits, least = 0.22) => {
		const isOwn = random() < 0.75;
		const thrown = readable(settings.colors, least);

		return !isOwn && suits(thrown)
			? thrown
			: pick(ONE_LINE_COLORS.map(({ colors }) => colors).filter(suits));
	};
	const { oneLine, ...rest } = pick(LOOKS)({ settings, between, pick, colorsOf });

	return {
		...settings,
		// Seldom dashed, and never with the lines so thin that they'd vanish.
		lineStyle: "solid",
		center: [0.5, 0.5],
		...rest,
		// To the edge and its ends left plain: the bare edge and the dots are for the one it starts as.
		oneLine: {
			...settings.oneLine,
			inset: 0,
			endDots: settings.oneLine.endDots.map((dot) => ({ ...dot, size: 0 })),
			...oneLine,
		},
	};
};
