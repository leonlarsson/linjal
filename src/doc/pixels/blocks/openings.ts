import { type IBlockRecipe } from "../block/recipe";

import { DOOR } from "./openings/doorPlain";
import { WINDOW } from "./openings/window";

export const OPENINGS: readonly IBlockRecipe[] = [DOOR, WINDOW];
