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
};

/** The whole shader of a shape. */
export const shaderOf = (shape: TGradientShape) => COMMON + SHAPES[shape] + MAIN;
