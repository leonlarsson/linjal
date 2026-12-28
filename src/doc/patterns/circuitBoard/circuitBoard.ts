import type { IPatternMade } from "#/doc/patterns/shared/patternMade";

import { type TPattern } from "../patternSchema";
import { madeFromCorner } from "../shared/markShapes";

import { circuitDrawn } from "./circuitDrawn";

/** Chips, traces between them and light that runs along. */
export const circuitBoard = (options: TPattern): IPatternMade =>
	madeFromCorner(options, circuitDrawn);
