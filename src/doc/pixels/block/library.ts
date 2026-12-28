import { BUILDING } from "../blocks/building";
import { BUILT } from "../blocks/built";
import { CASTLE } from "../blocks/castle";
import { CREATURES } from "../blocks/creatures";
import { FOOD } from "../blocks/food";
import { HOME } from "../blocks/home";
import { HOUSES } from "../blocks/houses";
import { KITCHEN } from "../blocks/kitchen";
import { LANDSCAPE } from "../blocks/landscape";
import { PLANTS } from "../blocks/plants";
import { ROCKS } from "../blocks/rocks";
import { SKY } from "../blocks/sky";
import { STREET } from "../blocks/street";
import { THINGS } from "../blocks/things";
import { TREES } from "../blocks/trees";
import { VEHICLES } from "../blocks/vehicles";

import type { IBlockGroup, IBlockRecipe } from "./recipe";

/** Every block there is to start from, by group. */
export const BLOCK_GROUPS: readonly IBlockGroup[] = [
	TREES,
	PLANTS,
	ROCKS,
	HOUSES,
	BUILT,
	LANDSCAPE,
	BUILDING,
	CASTLE,
	HOME,
	KITCHEN,
	THINGS,
	FOOD,
	STREET,
	VEHICLES,
	CREATURES,
	SKY,
];

const BY_ID = new Map<string, IBlockRecipe>(
	BLOCK_GROUPS.flatMap(({ blocks }) => blocks.map((block) => [block.id, block] as const)),
);
export const blockOf = (id: string) => BY_ID.get(id);
