import { STILL, type TPatternMotion } from "#/doc/patternMotion";
import { DEFAULT_PATTERN } from "#/doc/patterns";

import canyon from "../../examples/patterns/canyon.json";
import circuit from "../../examples/patterns/circuit.json";
import conveyor from "../../examples/patterns/conveyor.json";
import dial from "../../examples/patterns/dial.json";
import dust from "../../examples/patterns/dust.json";
import ember from "../../examples/patterns/ember.json";
import fireflies from "../../examples/patterns/fireflies.json";
import goldwork from "../../examples/patterns/goldwork.json";
import highlands from "../../examples/patterns/highlands.json";
import loom from "../../examples/patterns/loom.json";
import mending from "../../examples/patterns/mending.json";
import moonrise from "../../examples/patterns/moonrise.json";
import needle from "../../examples/patterns/needle.json";
import planets from "../../examples/patterns/planets.json";
import portal from "../../examples/patterns/portal.json";
import prism from "../../examples/patterns/prism.json";
import ribbons from "../../examples/patterns/ribbons.json";
import ripples from "../../examples/patterns/ripples.json";
import rotor from "../../examples/patterns/rotor.json";
import silk from "../../examples/patterns/silk.json";
import spiral from "../../examples/patterns/spiral.json";
import swell from "../../examples/patterns/swell.json";
import transit from "../../examples/patterns/transit.json";
import vortex from "../../examples/patterns/vortex.json";
import wildfire from "../../examples/patterns/wildfire.json";

import { DEFAULT_GRID, pictureOfHeld } from "./patternLink";
import type { TPatternSettings } from "./patterns";

/** A moving pattern to start from: one click on the patterns page puts it in hand to change. */
export interface IPatternExample {
	id: string;
	name: string;
	settings: TPatternSettings;
	motion: TPatternMotion;
}

const FALLBACK = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, width: 1920, height: 1080 };

const exampleOf = (id: string, name: string, held: unknown): IPatternExample => {
	const picture = pictureOfHeld(held, FALLBACK);
	return {
		id,
		name,
		settings: picture?.settings ?? DEFAULT_PATTERN,
		motion: picture?.motion ?? STILL,
	};
};

/**
 * The moving examples in `examples/patterns/`, in the order its README lists them. Each file is
 * a link's JSON, read as a link is, so an example made for an older version still draws as made.
 */
export const PATTERN_EXAMPLES: IPatternExample[] = [
	exampleOf("dust", "Dust", dust),
	exampleOf("prism", "Prism", prism),
	exampleOf("portal", "Portal", portal),
	exampleOf("vortex", "Vortex", vortex),
	exampleOf("circuit", "Circuit", circuit),
	exampleOf("swell", "Swell", swell),
	exampleOf("ember", "Ember", ember),
	exampleOf("silk", "Silk", silk),
	exampleOf("wildfire", "Wildfire", wildfire),
	exampleOf("planets", "Planets", planets),
	exampleOf("ripples", "Ripples", ripples),
	exampleOf("spiral", "Spiral", spiral),
	exampleOf("dial", "Dial", dial),
	exampleOf("conveyor", "Conveyor", conveyor),
	exampleOf("rotor", "Rotor", rotor),
	exampleOf("mending", "Mending", mending),
	exampleOf("needle", "Needle", needle),
	exampleOf("goldwork", "Goldwork", goldwork),
	exampleOf("canyon", "Canyon", canyon),
	exampleOf("moonrise", "Moonrise", moonrise),
	exampleOf("highlands", "Highlands", highlands),
	exampleOf("transit", "Transit", transit),
	exampleOf("loom", "Loom", loom),
	exampleOf("ribbons", "Ribbons", ribbons),
	exampleOf("fireflies", "Fireflies", fireflies),
];
