import { lightnessOf } from "#/lib/color";

import { whyNoRepeat } from "./patternRepeats";
import {
	makePattern,
	patternKindOf,
	randomPattern,
	type TPatternOptions,
	thrownCountsOf,
	withPlacedOf,
} from "./patterns";

/**
 * Holds: what a throw leaves alone. A pattern's settings are three things and its seed: what it is
 * (its kind, that kind's style and the marks' shape), its colors, and its layout, which is the
 * rest: how large, how many, how even, its lines and its frame.
 */

type TSettings = Omit<TPatternOptions, "box">;

export const PATTERN_HOLDS = ["kind", "colors", "layout"] as const;
export type TPatternHold = (typeof PATTERN_HOLDS)[number];
export type THeld = Record<TPatternHold, boolean>;

export const NOTHING_HELD: THeld = { kind: false, colors: false, layout: false };

/** The settings each hold keeps; the seed belongs to none, and the rest are the layout's. */
const KIND_SETTINGS = ["kind", "variant", "markShape"] as const;
const COLOR_SETTINGS = [
	"colors",
	"colorShares",
	"coloring",
	"gradientShape",
	"shadeStrength",
	"lineColor",
] as const;
const FRAME_SETTINGS = ["margin", "marginPaint", "borders", "clipsToMargin"] as const;

const picked = <TKey extends keyof TSettings>(from: TSettings, keys: readonly TKey[]) =>
	Object.fromEntries(keys.map((key) => [key, from[key]])) as Pick<TSettings, TKey>;

/** Settings with another pattern's frame: its margin, what fills that, and its borders. */
export const withFrameOf = (from: TSettings, to: TSettings): TSettings => ({
	...to,
	...picked(from, FRAME_SETTINGS),
});

/** An amount at the same place in another range as in its own, by even times. */
const samePlaceIn = (value: number, [low, high]: [number, number], [to, end]: [number, number]) => {
	const place = Math.log(value / low) / Math.log(high / low || 2);
	return Math.round(to * (end / to) ** Math.min(Math.max(place, -0.3), 1.3));
};

/**
 * The layout of a pattern on another. On another kind, its size and count are as large and as
 * many for that one as they were for their own, since a size means something else on each; and
 * the settings only that kind has are its own.
 */
const withLayoutOf = (from: TSettings, to: TSettings): TSettings => {
	const kept = { ...from, ...picked(to, KIND_SETTINGS), ...picked(to, COLOR_SETTINGS) };
	const next = { ...kept, seed: to.seed };
	if (from.kind === to.kind) {
		return next;
	}
	const { heat, dither, nuIndustrial, oneLine } = to;
	return {
		...next,
		heat,
		dither,
		nuIndustrial,
		oneLine,
		size: samePlaceIn(
			from.size,
			patternKindOf(from.kind).randomSizes,
			patternKindOf(to.kind).randomSizes,
		),
		count: Math.max(samePlaceIn(from.count, thrownCountsOf(from), thrownCountsOf(to)), 1),
	};
};

/** Light can't shine on paper: a glow thrown for a dark ground goes out on a light one. */
const withGlowFor = (from: TSettings, to: TSettings): TSettings => {
	const isLight = lightnessOf(to.colors[0]) > 0.62;
	const wasLight = lightnessOf(from.colors[0]) > 0.62;
	if (!isLight || wasLight) {
		return to;
	}
	// Of One line's glows the first is the one that's thrown.
	const [glow, ...added] = to.oneLine.glows;
	return {
		...to,
		heat: { ...to.heat, glowStrength: 0 },
		oneLine: glow ? { ...to.oneLine, glows: [{ ...glow, strength: 0 }, ...added] } : to.oneLine,
	};
};

/**
 * The colors of a pattern on another. How they're laid is a tiling's to say: from a kind that
 * doesn't, a tiling has its own way, but not light on the first color alone, which would lose
 * the others.
 */
const colorsOf = (from: TSettings, to: TSettings) => {
	const kept = picked(from, COLOR_SETTINGS);
	const isLaid = patternKindOf(from.kind).uses.includes("coloring");
	return isLaid || from.kind === to.kind
		? kept
		: {
				...kept,
				coloring: to.coloring === "facets" ? ("palette" as const) : to.coloring,
				gradientShape: to.gradientShape,
			};
};

/**
 * How One line's colors lie on it (`coloring`, `colorRuns`) is among its own settings but goes with
 * the colors: held with them, and thrown with them when only the layout is held. Colors that go by
 * the shape in the line aren't put on a line without one, which would be all one color.
 */
const withOwnColoring = (from: TSettings, thrown: TSettings, next: TSettings, held: THeld) => {
	if (from.kind !== "oneLine" || next.kind !== "oneLine" || held.colors === held.layout) {
		return next;
	}
	const { coloring, colorRuns } = (held.colors ? from : thrown).oneLine;
	const hasShape = next.oneLine.focuses.some(({ shape }) => shape !== "none");
	return coloring === "focus" && !hasShape
		? next
		: { ...next, oneLine: { ...next.oneLine, coloring, colorRuns } };
};

/** Settings thrown over others, with what's held as it was. */
export const withHeld = (from: TSettings, thrown: TSettings, held: THeld): TSettings => {
	let next = thrown;
	if (held.kind) {
		next = { ...next, ...picked(from, KIND_SETTINGS) };
	}
	if (held.colors) {
		next = withGlowFor(thrown, { ...next, ...colorsOf(from, next) });
	}
	if (held.layout) {
		next = withLayoutOf(from, next);
	}
	return withOwnColoring(from, thrown, next, held);
};

/**
 * A throw for a pattern in hand (its `kind` given, of that one): one that repeats stays a tile
 * laid as it was, so its throw is of a kind that can, in a style that can.
 */
export const randomPatternFor = (
	{ repeats, repeatLayout }: Pick<TSettings, "repeats" | "repeatLayout">,
	seed: number,
	kind?: TSettings["kind"],
) => {
	const couldRepeat = !kind || whyNoRepeat({ kind }) === null;
	let thrown = randomPattern(seed, kind);
	for (let next = seed + 1; repeats && couldRepeat && whyNoRepeat(thrown); next++) {
		thrown = randomPattern(next, kind);
	}
	return { ...thrown, repeats, repeatLayout };
};

/** A throw of everything that isn't held: Randomize, or with `keepsKind` Remix. */
export const thrownFrom = <T extends TSettings>(
	settings: T,
	seed: number,
	held: THeld,
	keepsKind = false,
): T => {
	const kind = keepsKind || held.kind ? settings.kind : undefined;
	const thrown = randomPatternFor(settings, seed, kind);
	// What someone placed or added is theirs to keep, as long as the pattern stays what it is.
	const kept = kind ? withPlacedOf(settings, thrown) : thrown;
	return { ...settings, ...withHeld(settings, kept, held) };
};

/** A pattern small enough to make in a moment, whose lines and marks are where they'd be in a large one. */
const drawnSmall = (settings: TSettings) => {
	const { shapes } = makePattern({
		...settings,
		count: Math.min(settings.count, 60),
		box: { minX: 0, minY: 0, maxX: 480, maxY: 270 },
	});
	return JSON.stringify(
		shapes.map(({ points, fill, surfaces, transform }) => [
			points.map((point) => [Math.round(point.x), Math.round(point.y)]),
			fill,
			Object.values(surfaces),
			transform,
		]),
	);
};

/** Whether another seed gives this pattern another look: plain hexagons are the same every time. */
export const seedMatters = (settings: TSettings) =>
	drawnSmall(settings) !== drawnSmall({ ...settings, seed: settings.seed + 1 });
