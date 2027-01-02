import type { TGradientShape } from "#/doc/gradients/gradientSchema";

import type { TUniforms } from "../uniforms";

import { AURORA } from "./aurora";
import { BEAMS } from "./beams";
import { BLOOM } from "./bloom";
import { BUBBLES } from "./bubbles";
import { CARAFE } from "./carafe";
import { CELLOPHANE } from "./cellophane";
import { CLOUDS } from "./clouds";
import { COCOON } from "./cocoon";
import { COMMON, MAIN } from "./common";
import { CORDS } from "./cords";
import { CRYSTAL } from "./crystal";
import { DELTA } from "./delta";
import { DRAPE } from "./drape";
import { DUNES } from "./dunes";
import { ECHO } from "./echo";
import { EMBER } from "./ember";
import { FADE } from "./fade";
import { FILAMENT } from "./filament";
import { FRINGE } from "./fringe";
import { GLEAM } from "./gleam";
import { GLOBE } from "./globe";
import { HAZE } from "./haze";
import { INK } from "./ink";
import { type TChanceAt, withKnown } from "./known";
import { LENS } from "./lens";
import { MERCURY } from "./mercury";
import { MESH } from "./mesh";
import { NACRE } from "./nacre";
import { ORBIT } from "./orbit";
import { PEARLS } from "./pearls";
import { PETALS } from "./petals";
import { PLEATS } from "./pleats";
import { feathersOf, PLUME } from "./plume";
import { POOL } from "./pool";
import { RELIEF } from "./relief";
import { RING } from "./ring";
import { SHEETS } from "./sheets";
import { SHELL } from "./shell";
import { SHORE } from "./shore";
import { SMOKE } from "./smoke";
import { STRANDS } from "./strands";
import { STRATA } from "./strata";
import { SUNBURST } from "./sunburst";
import { TURBINE } from "./turbine";
import { VEIL } from "./veil";
import { WHIRL } from "./whirl";

const SHAPES: Record<TGradientShape, string> = {
	drape: DRAPE,
	mercury: MERCURY,
	ink: INK,
	ember: EMBER,
	haze: HAZE,
	orbit: ORBIT,
	veil: VEIL,
	fade: FADE,
	bloom: BLOOM,
	shore: SHORE,
	pleats: PLEATS,
	strands: STRANDS,
	dunes: DUNES,
	beams: BEAMS,
	aurora: AURORA,
	pool: POOL,
	crystal: CRYSTAL,
	petals: PETALS,
	bubbles: BUBBLES,
	smoke: SMOKE,
	relief: RELIEF,
	pearls: PEARLS,
	shell: SHELL,
	mesh: MESH,
	turbine: TURBINE,
	sunburst: SUNBURST,
	carafe: CARAFE,
	sheets: SHEETS,
	cords: CORDS,
	clouds: CLOUDS,
	ring: RING,
	echo: ECHO,
	strata: STRATA,
	plume: PLUME,
	gleam: GLEAM,
	nacre: NACRE,
	filament: FILAMENT,
	whirl: WHIRL,
	globe: GLOBE,
	cellophane: CELLOPHANE,
	cocoon: COCOON,
	delta: DELTA,
	lens: LENS,
	fringe: FRINGE,
};

/** What stays in its place as a shape zooms, for one that has no middle of its own. */
const HEART = `
vec2 heart() {
	return vec2(0.0);
}
`;

/** What some of them make of their seed, once for a whole picture. */
const WORKED_OUT: Partial<Record<TGradientShape, (chance: TChanceAt) => number[]>> = {
	plume: feathersOf,
};

const KNOWN = Object.fromEntries(
	Object.entries(SHAPES).map(([shape, own]) => [
		shape,
		withKnown(own, WORKED_OUT[shape as TGradientShape]),
	]),
) as Record<TGradientShape, ReturnType<typeof withKnown>>;

/** The whole shader of a shape. */
export const shaderOf = (shape: TGradientShape) => {
	const { source } = KNOWN[shape];

	return COMMON + source + (source.includes("vec2 heart()") ? "" : HEART) + MAIN;
};

/** What was worked out last: several looks at a picture ask for the same. */
const lately = new Map<string, TUniforms[string]>();

/** What a shape is told that's the same all over the picture, whatever is set. */
export const knownBy = (shape: TGradientShape, seed: number) => {
	const key = `${shape} ${seed}`;
	const known = lately.get(key) ?? KNOWN[shape].known(seed);

	if (lately.size > 40) {
		lately.clear();
	}

	lately.set(key, known);

	return known;
};
