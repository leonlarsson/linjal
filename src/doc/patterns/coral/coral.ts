import type { IPatternMade } from "#/doc/patterns/shared/patternMade";

import { type TPattern } from "../patternSchema";
import { madeFromCorner } from "../shared/markShapes";

import { coralDrawn } from "./coralDrawn";

/** Closed lines that grow, and fold because they can't touch. */
export const coral = (options: TPattern): IPatternMade => madeFromCorner(options, coralDrawn);
