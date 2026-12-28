import { lightnessOf } from "#/lib/color";

import { withExtraThrow } from "./extraThrows";
import { patternKindOf } from "./kinds/kinds";
import { makePattern } from "./makePattern";
import { withPlacesDealt } from "./opArt/opArtLook";
import type { TPattern } from "./patternSchema";
import { randomPattern, thrownCountsOf } from "./random";
import { withLandformsStanding } from "./ridgelines/landforms";
import { ownPatch, ownValueOf } from "./settings/ownSettings";
import { whyNoRepeat } from "./shared/repeats";
import { withSkyKeptInSight } from "./sky";

/**
 * Holds: what a throw leaves alone. A pattern's settings are three things and its seed: what it is
 * (its kind, that kind's style and the marks' shape), its colors, and its layout, which is the
 * rest: how large, how many, how even, its lines and its frame.
 */

type TSettings = Omit<TPattern, "box">;

interface IPictureSize {
	width: number;
	height: number;
}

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
/** The same among the settings only one kind has: how its colors are dealt and laid. */
export const OWN_COLOR_SETTINGS = [
	"sashiko.threadColoring",
	"sashiko.shadeVariation",
	"sashiko.accentShare",
	"ridgelines.colorsBy",
	"ridgelines.peakLine",
	"ridgelines.peakBands",
	"city.colorsBy",
	"city.colorSets",
	"weave.warpOrder",
	"weave.warpRun",
	"weave.weftOrder",
	"weave.weftRun",
	"weave.splitsColors",
	"oneLine.coloring",
	"oneLine.colorRuns",
	"opArt.inksBy",
];
const FRAME_SETTINGS = ["margin", "marginPaint", "borders", "clipsToMargin"] as const;

const picked = <TKey extends keyof TSettings>(from: TSettings, keys: readonly TKey[]) =>
	Object.fromEntries(keys.map((key) => [key, from[key]])) as Pick<TSettings, TKey>;

/** Whether a One line's colors go by a shape another hasn't, on which they'd all be one. */
const missesShapeOf = (from: TSettings, to: TSettings) =>
	from.oneLine.coloring === "focus" && to.oneLine.focuses.length === 0;

/** Settings with how another pattern of the kind deals its colors, where that's the kind's own to say. */
const withOwnColorsOf = (from: TSettings, to: TSettings): TSettings =>
	from.kind !== to.kind || missesShapeOf(from, to)
		? to
		: OWN_COLOR_SETTINGS.reduce<TSettings>((next, path) => {
				const value = ownValueOf(from, path);

				return value === undefined ? next : { ...next, ...ownPatch(next, path, value) };
			}, to);

/** Settings with the draft someone drew in another, which goes with its style. */
const withOwnDraftOf = (from: TSettings, to: TSettings): TSettings => ({
	...to,
	weave: { ...to.weave, ownDraft: from.weave.ownDraft },
});

/** Settings with another pattern's frame: its margin, what fills that, and its borders. */
export const withFrameOf = (from: TSettings, to: TSettings): TSettings => ({
	...to,
	...picked(from, FRAME_SETTINGS),
});

/** An amount at the same place in another range as in its own, by even times. */
const samePlaceIn = (value: number, [low, high]: [number, number], [to, end]: [number, number]) => {
	// A kind thrown at one size alone has no place in its range: it goes to the other's middle.
	const place = high > low && low > 0 ? Math.log(value / low) / Math.log(high / low) : 0.5;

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
		// Whether a weft takes its warp's stripes is the stripes' own to say, and they stay.
		const isListed = from.weave.warpStripes.length > 0;

		return withOwnColorsOf(isListed ? from : to, withOwnDraftOf(to, next));
	}

	const {
		heat,
		dither,
		nuIndustrial,
		sashiko,
		ridgelines,
		city,
		weave,
		oneLine,
		opArt,
		pixelLand,
		guilloche,
		botanical,
		engraving,
		spectrogram,
		scanlines,
		growth,
		split,
		lightBars,
		glassLights,
		ascii,
		readouts,
		figures,
		coral,
		map,
		circuitBoard,
		turing,
	} = to;

	return {
		...next,
		heat,
		dither,
		nuIndustrial,
		sashiko,
		ridgelines,
		city,
		weave,
		oneLine,
		opArt,
		pixelLand,
		guilloche,
		botanical,
		engraving,
		spectrogram,
		scanlines,
		growth,
		split,
		lightBars,
		glassLights,
		ascii,
		readouts,
		figures,
		coral,
		map,
		circuitBoard,
		turing,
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

	const { heat, ridgelines, oneLine } = to;
	// Of One line's glows the first is the one that's thrown.
	const [glow, ...added] = oneLine.glows;

	return {
		...to,
		heat: { ...heat, glowStrength: 0 },
		ridgelines: {
			...ridgelines,
			glowStrength: 0,
			// One someone placed has the halo they gave it.
			orbs: ridgelines.orbs.map((orb) => (orb.isPlaced ? orb : { ...orb, halo: 0 })),
		},
		oneLine: glow ? { ...oneLine, glows: [{ ...glow, strength: 0 }, ...added] } : oneLine,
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

/** Settings thrown over others, with what's held as it was. */
export const withHeld = (from: TSettings, thrown: TSettings, held: THeld): TSettings => {
	let next = thrown;

	if (held.kind) {
		next = withOwnDraftOf(from, { ...next, ...picked(from, KIND_SETTINGS) });
	}

	if (held.colors) {
		next = withGlowFor(thrown, withOwnColorsOf(from, { ...next, ...colorsOf(from, next) }));
	}

	if (held.layout) {
		next = withLayoutOf(from, next);
	}

	return next;
};

/**
 * A throw for a pattern in hand (its `kind` given, of that one): one that repeats stays a tile
 * laid as it was, so its throw is of a kind that can, in a style that can. What's done to the
 * picture stays too: a throw is of what's under it.
 */
export const randomPatternFor = (
	{
		repeats,
		repeatLayout,
		finishes = [],
	}: Pick<TSettings, "repeats" | "repeatLayout"> & Partial<Pick<TSettings, "finishes">>,
	seed: number,
	kind?: TSettings["kind"],
) => {
	const couldRepeat = !kind || whyNoRepeat({ kind }) === null;
	let thrown = randomPattern(seed, kind);

	for (let next = seed + 1; repeats && couldRepeat && whyNoRepeat(thrown); next++) {
		thrown = randomPattern(next, kind);
	}

	return { ...thrown, repeats, repeatLayout, finishes };
};

/** Another throw of the same settings, by another seed: Shuffle. */
export const shuffled = <T extends TSettings>(
	settings: T,
	seed = settings.seed + 1,
	picture?: IPictureSize,
): T => withPlacesDealt(withSkyKeptInSight(settings, { ...settings, seed }, picture));

/**
 * A throw of everything that isn't held: Randomize, or with `keepsKind` Remix. What someone placed
 * goes too, unless the layout is held, so a throw always gives another picture (Undo brings back
 * the one before). In a picture as large as `picture`, which says where the land comes to stand in it.
 */
export const thrownFrom = <T extends TSettings>(
	settings: T,
	seed: number,
	held: THeld,
	keepsKind = false,
	picture?: IPictureSize,
): T => {
	const kind = keepsKind || held.kind ? settings.kind : undefined;
	const thrown = randomPatternFor(settings, seed, kind);
	const all = { ...settings, ...withHeld(settings, thrown, held) };

	if (held.layout) {
		// Suns and moons, peaks and valleys someone placed stay where they are, in sight.
		return kind ? withSkyKeptInSight(settings, withLandformsStanding(settings, all), picture) : all;
	}

	const extra = withExtraThrow(all, seed, held.colors);

	// A pattern that repeats has to stay one that can.
	return settings.repeats && whyNoRepeat(extra) ? all : extra;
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
	drawnSmall(settings) !== drawnSmall(shuffled(settings));
