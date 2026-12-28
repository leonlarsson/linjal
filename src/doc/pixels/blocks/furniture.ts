import { type IBlockRecipe } from "../block/recipe";

import { BED } from "./furniture/bed";
import { CHAIR } from "./furniture/chair";
import { FLOOR_LAMP } from "./furniture/floorLamp";
import { SOFA } from "./furniture/sofa";
import { TABLE } from "./furniture/table";
import { TABLE_LAMP } from "./furniture/tableLamp";

export const FURNITURE: readonly IBlockRecipe[] = [TABLE, CHAIR, TABLE_LAMP, FLOOR_LAMP, BED, SOFA];
