import { whyNoPlantRepeat } from "#/doc/patterns/botanical/plantStyles";
import { type TPattern } from "#/doc/patterns/patternSchema";
import type { TKind } from "#/doc/patterns/shared/repeats/tilingTable";

import { type ITiling, TILINGS } from "./tilingTable";

/**
 * Patterns that repeat.
 * A tiling is the same again after certain steps,.
 */

const ROUND_A_MIDDLE = "is drawn round one middle, so its edges never meet.";

/** Why a kind can't be a tile that repeats. */
const NEVER_REPEATS: Partial<Record<TKind, string>> = {
	penrose: "Penrose tiles never repeat.",
	rays: `Rays ${ROUND_A_MIDDLE.replace("is", "are")}`,
	rings: `Rings ${ROUND_A_MIDDLE.replace("is", "are")}`,
	heatmap: "A heat map's paths run between the hotspots of one picture, so its edges never meet.",
	nuIndustrial: "Nu Industrial is laid out as one sheet, from edge to edge.",
	ridgelines: "Ridgelines run from the horizon to the front, so top and bottom never meet.",
	isometricCity: "A city is built round its own centers, from edge to edge of one picture.",
	opArt: "Op art's warps bend one picture as a whole, so its edges never meet.",
	pixelLand: "A land runs from the sky to the front, so top and bottom never meet.",
	guilloche: "A guilloche is composed as one picture, whose edges never meet.",
	engraving: "An Engraving is one lit picture, so its edges never meet.",
	spectrogram:
		"A spectrogram has low notes at the bottom and high ones at the top, so those never meet.",
	scanlines: "A screen is of one picture, whose edges never meet.",
	growth: "Growth runs from one side to the other, so those never meet.",
	glassLights: "Glass lights is of a few pieces of glass in the dark, whose edges never meet.",
	turing: "What grows at one edge knows nothing of the other, so its edges never meet.",
	circuitBoard: "A trace that leaves at one edge comes in at none, so its edges never meet.",
	metro: "A line that leaves at one edge comes in at none, so its edges never meet.",
	map: "A map is one piece of land, whose edges never meet.",
	flux: "Flux is one picture of light, whose edges never meet.",
	carved: "It's one stretch of land, whose edges never meet.",
	blackHole: "It's one stretch of sky, whose edges never meet.",
	petals: "It grows from its middles outward, so its edges never meet.",
	midCentury: "It's composed for one picture, whose edges never meet.",
	folded: "Its strips stand in one place, whose edges never meet.",
	wireframe: "It's a view into the distance, whose edges never meet.",
	marbling: "Ink that's drawn out at one edge knows nothing of the other, so its edges never meet.",
	coral: "It grows inside the picture, so its edges never meet.",
	figures: "Its cards are laid out in one picture, whose edges never meet.",
	readouts: "Its cards are laid out in one picture, whose edges never meet.",
	ascii: "ASCII is one picture, whose edges never meet.",
	lightBars: "Light bars are rows of light with dark around them, whose edges never meet.",
	splitColor: "Split color is of one figure or a few, whose edges never meet.",
	dither: "A dither is of one picture, whose edges never meet.",
};

/** The kinds made to repeat that aren't tilings: each asks the wrap where its things go. */
const WRAPPED: TKind[] = [
	"cells",
	"shards",
	"splinters",
	"stripes",
	"waves",
	"peaks",
	"steps",
	"plaid",
	"scales",
	"arches",
	"wash",
	"bubbles",
	"dots",
	"blobs",
	"confetti",
	"contours",
	"truchet",
	"flow",
	"botanical",
];

/** Styles kept for old links whose lines run round what they fill, along the box's edge too. */
const OLD_CONTOURS = ["map", "outlined"];

export type TKindAndStyle = Pick<TPattern, "kind"> & Partial<Pick<TPattern, "variant">>;

/** Why a pattern can't be a tile that repeats, or null when it can. Without a style, why its kind can't. */
export const whyNoRepeat = ({ kind, variant }: TKindAndStyle): string | null => {
	if (kind === "contours" && variant && OLD_CONTOURS.includes(variant)) {
		return "This older style can't repeat. Pick Lines or Bands.";
	}

	if (kind === "botanical" && variant) {
		return whyNoPlantRepeat(variant);
	}

	return (
		NEVER_REPEATS[kind] ??
		(TILINGS[kind] || WRAPPED.includes(kind) ? null : "This kind can't repeat yet.")
	);
};

/** Whether a pattern is drawn as a tile that repeats. */
export const isRepeating = (options: TKindAndStyle & Pick<TPattern, "repeats">) =>
	options.repeats && whyNoRepeat(options) === null;

/** After what steps a tiling is the same again as it's colored now. */
export const againOf = (tiling: ITiling, options: TPattern) =>
	tiling.again(options.coloring === "tiled" ? options.colors.length : 0, options);
