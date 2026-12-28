import { type IBlockGroup } from "../block/recipe";

import { MEADOW } from "./landscape/alpineMeadow";
import { ALPS } from "./landscape/alps";
import { CLOUDS } from "./landscape/cloudBank";
import { CRAG } from "./landscape/crag";
import { ROAD } from "./landscape/dirtRoad";
import { MIST } from "./landscape/mist";
import { FIRS } from "./landscape/standOfFirs";
import { WOOD } from "./landscape/woodedHill";

export const LANDSCAPE: IBlockGroup = {
	id: "landscape",
	name: "Landscapes",
	blocks: [ALPS, CRAG, WOOD, FIRS, MEADOW, ROAD, CLOUDS, MIST],
};
