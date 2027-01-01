import type { TPattern } from "../patternSchema";
import { madeFromCorner } from "../shared/markShapes";
import type { IPatternMade } from "../shared/patternMade";

import { metroDrawn } from "./metro";

/** A metro map, the same wherever on a page it lies. */
export const metro = (options: TPattern): IPatternMade => madeFromCorner(options, metroDrawn);
