import type { TGradientShape } from "#/doc/gradients/gradientSchema";

import { AURORA } from "./aurora";
import { BEAMS } from "./beams";
import { BLOOM } from "./bloom";
import { COMMON, MAIN } from "./common";
import { DUNES } from "./dunes";
import { EMBER } from "./ember";
import { FADE } from "./fade";
import { HAZE } from "./haze";
import { INK } from "./ink";
import { MERCURY } from "./mercury";
import { ORBIT } from "./orbit";
import { PLEATS } from "./pleats";
import { POOL } from "./pool";
import { CRYSTAL } from "./crystal";
import { PETALS } from "./petals";
import { BUBBLES } from "./bubbles";
import { SMOKE } from "./smoke";
import { RELIEF } from "./relief";
import { PEARLS } from "./pearls";
import { SHELL } from "./shell";
import { SHORE } from "./shore";
import { SILK } from "./silk";
import { STRANDS } from "./strands";
import { VEIL } from "./veil";

const SHAPES: Record<TGradientShape, string> = {
	silk: SILK,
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
};

/** The whole shader of a shape. */
export const shaderOf = (shape: TGradientShape) => COMMON + SHAPES[shape] + MAIN;
