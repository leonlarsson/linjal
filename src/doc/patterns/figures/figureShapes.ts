import { degToRad, type TVec } from "#/lib/math";

import { emblem } from "./figures/emblem";
import { type IFigure, type TFigure } from "./figures/figure";
import { knot, moire } from "./figures/knots";
import { burst, orb, rings, rosette, whorl } from "./figures/roundFigures";
import { blocks, dots, nested, pleats, slats, stack } from "./figures/stackedFigures";

export const FIGURE_SHAPES: Record<TFigure, IFigure> = {
	rosette: {
		label: "Rosette",
		uses: ["lobeCount", "hole", "bend", "accentShare"],
		words: ["CORONA", "BLOOM", "AUREOLE", "WREATH"],
		draw: rosette,
	},
	rings: {
		label: "Rings",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["TIDE", "ECHO", "DRIFT", "BASALT"],
		draw: rings,
	},
	nested: {
		label: "Nested",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["DEPTH", "SHAFT", "INWARD", "VAULT"],
		draw: nested,
	},
	blocks: {
		label: "Blocks",
		uses: ["hole", "bend", "swell", "accentShare"],
		words: ["CITADEL", "QUARRY", "MASS", "TERRACE"],
		draw: blocks,
	},
	dots: {
		label: "Dots",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["GRAIN", "CHORUS", "SWARM", "TEMPO"],
		draw: dots,
	},
	pleats: {
		label: "Pleats",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["CREASE", "FAN", "PLISSE", "LOUVER"],
		draw: pleats,
	},
	orb: {
		label: "Orb",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["ECLIPSE", "NOON", "GLOBE", "DUSK"],
		draw: orb,
	},
	knot: {
		label: "Knot",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["TETHER", "KNOT", "LOOP", "BOND"],
		draw: knot,
	},
	whorl: {
		label: "Whorl",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["VORTEX", "MAELSTROM", "NAUTILUS", "TURBINE"],
		draw: whorl,
	},
	burst: {
		label: "Burst",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["NOVA", "SIGNAL", "FLARE", "ZENITH"],
		draw: burst,
	},
	stack: {
		label: "Stack",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["TOTEM", "COLUMN", "SPINDLE", "TOWER"],
		draw: stack,
	},
	slats: {
		label: "Slats",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["ORBIT", "CAROUSEL", "GYRE", "HOOP"],
		draw: slats,
	},
	moire: {
		label: "Moiré",
		uses: ["lobeCount", "hole", "bend", "lean", "accentShare"],
		words: ["BEAT", "TREMOLO", "SHIMMER", "PHASE"],
		draw: moire,
	},
	emblem: {
		label: "Emblem",
		uses: ["hole", "bend", "swell", "accentShare"],
		words: ["SEAL", "EMBLEM", "MOSAIC", "CREST"],
		draw: emblem,
	},
};

export const figureTurnOf = (degrees: number, [cx, cy]: TVec, scale: number) => {
	const [cos, sin] = [Math.cos(degToRad(degrees)) * scale, Math.sin(degToRad(degrees)) * scale];

	return ([x, y]: TVec): TVec => [
		cx + (x - cx) * cos - (y - cy) * sin,
		cy + (x - cx) * sin + (y - cy) * cos,
	];
};
