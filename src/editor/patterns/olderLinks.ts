import { z } from "zod";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { startingCompositionOf } from "#/doc/patterns/engraving/engravingLook";
import { partsOfStyle } from "#/doc/patterns/guilloche/guillocheLook";
import { variantOf } from "#/doc/patterns/kinds/kinds";
import { drawsLines } from "#/doc/patterns/lines";
import { startingLandformsOf } from "#/doc/patterns/ridgelines/landforms";
import { RidgelinesWaveSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import { USUAL_HEIGHT } from "#/doc/patterns/ridgelines/ridgelineWaves";
import { roomOfScanlines } from "#/doc/patterns/scanlines/scanlinesLook";
import { roomOfStyle } from "#/doc/patterns/spectrogram/spectrogramLook";

/**
 * Version 0 to 1: a link from before Chevrons changed (which came just before shares did), as
 * older copies of other apps still make them. Its Chevrons are the Classic style, which draws
 * them as they were, unless it names Up or Down, which came with the change.
 */
const version0To1 = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const isNewStyle = ["up", "down", "classic"].includes(String(pattern.variant));

	return pattern.kind === "chevrons" && !isNewStyle ? { ...pattern, variant: "classic" } : pattern;
};

/**
 * Version 1 to 2, when every kind's lines came to follow one model (`linesOf()`):
 * - Contours' Map is Bands with its contour lines on. A Map that also had Outlines, and Bands
 *   with Outlines (a line round each band), keep the styles kept for them, Map and Outlined.
 * - Line color now colours the lines of kinds drawn in lines, which took their colours from the
 *   colors alone; an older link's goes, so they keep those.
 */
const version1To2 = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const { kind, variant, hasLines } = { ...DEFAULT_PATTERN, ...pattern };

	if (kind === "contours" && variant === "map" && !hasLines) {
		return { ...pattern, variant: "bands", hasLines: true, lineColor: null };
	}

	if (kind === "contours" && variant === "bands" && hasLines) {
		return { ...pattern, variant: "outlined" };
	}

	if (drawsLines({ kind, variant })) {
		return { ...pattern, lineColor: null };
	}

	return pattern;
};

/**
 * Version 13 to 14, when the height of a wave of Ridgelines' lines came to say how high it is:
 * until then the waves shared out one height, as high in all as those a land starts with.
 */
const version13To14 = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const land = pattern.ridgelines as { waves?: unknown } | undefined;
	const waves = z.array(RidgelinesWaveSchema).safeParse(land?.waves);
	const whole = waves.data?.reduce((sum, { height }) => sum + height, 0) ?? 0;

	return waves.success && whole > 0
		? {
				...pattern,
				ridgelines: {
					...land,
					waves: waves.data.map((wave) => ({
						...wave,
						height: (wave.height * USUAL_HEIGHT) / whole,
					})),
				},
			}
		: pattern;
};

/** A land whose link says nothing of its peaks and valleys has those its style starts with. */
const withLandformsSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const land = (pattern.ridgelines ?? {}) as Record<string, unknown>;

	return pattern.kind !== "ridgelines" || typeof land !== "object" || land.landforms
		? pattern
		: {
				...pattern,
				ridgelines: { ...land, landforms: startingLandformsOf(String(pattern.variant ?? "")) },
			};
};

/** A guilloche whose link names none of its parts has those its style is composed of. */
const withPartsSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const guilloche = (pattern.guilloche ?? {}) as Record<string, unknown>;
	const isSaid = ["fields", "ribbons", "rosettes", "borders"].some((list) => guilloche[list]);

	return pattern.kind !== "guilloche" || typeof guilloche !== "object" || isSaid
		? pattern
		: { ...pattern, guilloche: { ...guilloche, ...partsOfStyle(String(pattern.variant ?? "")) } };
};

/** An Engraving whose link says nothing of what's in it has what its style starts with. */
const withFormsSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	if (pattern.kind !== "engraving" || typeof (pattern.engraving ?? {}) !== "object") {
		return pattern;
	}

	const { variant } = { ...DEFAULT_PATTERN, ...pattern };
	const start = startingCompositionOf(variantOf({ kind: "engraving", variant: String(variant) }));

	return { ...pattern, engraving: { ...start, ...(pattern.engraving as object | undefined) } };
};

/** A Spectrogram whose link doesn't say how it rings and hums does so as its style does. */
const withRoomSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	if (pattern.kind !== "spectrogram" || typeof (pattern.spectrogram ?? {}) !== "object") {
		return pattern;
	}

	const { variant } = { ...DEFAULT_PATTERN, ...pattern };
	const room = roomOfStyle(variantOf({ kind: "spectrogram", variant: String(variant) }));

	return { ...pattern, spectrogram: { ...room, ...(pattern.spectrogram as object | undefined) } };
};

/** Scanlines whose link doesn't say what its screen is like has the one its style brings along. */
const withScreenSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	if (pattern.kind !== "scanlines" || typeof (pattern.scanlines ?? {}) !== "object") {
		return pattern;
	}

	const { variant } = { ...DEFAULT_PATTERN, ...pattern };
	const screen = roomOfScanlines(variantOf({ kind: "scanlines", variant: String(variant) }));

	return { ...pattern, scanlines: { ...screen, ...(pattern.scanlines as object | undefined) } };
};

/**
 * What brings an older link's settings to the next version, by the version it starts from.
 * The versions left out changed only what's thrown.
 */
const STEPS: Record<number, (pattern: Record<string, unknown>) => Record<string, unknown>> = {
	0: version0To1,
	1: version1To2,
	13: version13To14,
};

/** Parts a link may leave out, which its style then fills in. */
const SAID = [withLandformsSaid, withPartsSaid, withFormsSaid, withRoomSaid, withScreenSaid];

/**
 * A link's settings as this version draws what they drew in the version it was made for.
 * A change that makes the same settings draw something else raises `PATTERN_LINK_VERSION` and adds its step to `STEPS`.
 */
export const olderToNow = (version: number, pattern: object): object => {
	const steps = Object.entries(STEPS).filter(([from]) => Number(from) >= version);

	return [...steps.map(([, step]) => step), ...SAID].reduce(
		(settings, step) => step(settings),
		pattern as Record<string, unknown>,
	);
};
