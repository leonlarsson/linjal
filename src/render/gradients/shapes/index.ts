import type { TGradientShape } from "#/doc/gradients/gradientSchema";

import { AURORA } from "./aurora";
import { BEAMS } from "./beams";
import { BLOOM } from "./bloom";
import { BUBBLES } from "./bubbles";
import { CARAFE } from "./carafe";
import { CELLOPHANE } from "./cellophane";
import { CLOUDS } from "./clouds";
import { COMMON, MAIN } from "./common";
import { CORDS } from "./cords";
import { CRYSTAL } from "./crystal";
import { DRAPE } from "./drape";
import { DUNES } from "./dunes";
import { ECHO } from "./echo";
import { EMBER } from "./ember";
import { FADE } from "./fade";
import { FILAMENT } from "./filament";
import { GLEAM } from "./gleam";
import { GLOBE } from "./globe";
import { HAZE } from "./haze";
import { INK } from "./ink";
import { MERCURY } from "./mercury";
import { MESH } from "./mesh";
import { NACRE } from "./nacre";
import { ORBIT } from "./orbit";
import { PEARLS } from "./pearls";
import { PETALS } from "./petals";
import { PLEATS } from "./pleats";
import { PLUME } from "./plume";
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
};

/** What stays in its place as a shape zooms, for one that has no middle of its own. */
const HEART = `
vec2 heart() {
	return vec2(0.0);
}
`;

/** The whole shader of a shape. */
export const shaderOf = (shape: TGradientShape) => {
	const own = SHAPES[shape];

	return COMMON + own + (own.includes("vec2 heart()") ? "" : HEART) + MAIN;
};
