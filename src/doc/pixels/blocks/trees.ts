import { type IBlockGroup } from "../block/recipe";

import { ACACIA } from "./trees/acacia";
import { APPLE_TREE } from "./trees/appleTree";
import { BAMBOO_CLUMP } from "./trees/bambooClump";
import { BANANA_PLANT } from "./trees/bananaPlant";
import { BAOBAB } from "./trees/baobab";
import { BARE_TREE } from "./trees/bareTree";
import { BIRCH } from "./trees/birch";
import { BONSAI } from "./trees/bonsai";
import { CHERRY_TREE } from "./trees/cherryTree";
import { CYPRESS } from "./trees/cypress";
import { DOOR_TREE } from "./trees/doorTree";
import { DRAGON_TREE } from "./trees/dragonTree";
import { GOLDEN_BIRCH } from "./trees/goldenBirch";
import { HAUNTED_TREE } from "./trees/hauntedTree";
import { HOLIDAY_TREE } from "./trees/holidayTree";
import { HOLLOW_LOG } from "./trees/hollowLog";
import { JUNGLE_TREE } from "./trees/jungleTree";
import { LEMON_TREE } from "./trees/lemonTree";
import { MAGIC_TREE } from "./trees/magicTree";
import { MANGROVE } from "./trees/mangrove";
import { MAPLE } from "./trees/maple";
import { OAK, PINE } from "./trees/oakAndPine";
import { OAK_TREEHOUSE } from "./trees/oakTreehouse";
import { OLIVE_TREE } from "./trees/oliveTree";
import { ORANGE_TREE } from "./trees/orangeTree";
import { PALM } from "./trees/palm";
import { POPLAR } from "./trees/poplar";
import { REDWOOD } from "./trees/redwood";
import { SAPLING } from "./trees/sapling";
import { SNOWY_PINE } from "./trees/snowyPine";
import { STRUCK_TREE } from "./trees/struckTree";
import { SWING_TREE } from "./trees/swingTree";
import { TOPIARY } from "./trees/topiary";
import { TOPIARY_SPIRAL } from "./trees/topiarySpiral";
import { TREE_STUMP } from "./trees/treeStump";
import { WILLOW } from "./trees/willow";
import { WISTERIA } from "./trees/wisteria";

export const TREES: IBlockGroup = {
	id: "trees",
	name: "Trees",
	blocks: [
		OAK,
		BIRCH,
		WILLOW,
		CHERRY_TREE,
		MAPLE,
		GOLDEN_BIRCH,
		POPLAR,
		CYPRESS,
		PINE,
		SNOWY_PINE,
		HOLIDAY_TREE,
		REDWOOD,
		APPLE_TREE,
		ORANGE_TREE,
		LEMON_TREE,
		OLIVE_TREE,
		ACACIA,
		BAOBAB,
		MANGROVE,
		PALM,
		BANANA_PLANT,
		BAMBOO_CLUMP,
		BONSAI,
		TOPIARY,
		TOPIARY_SPIRAL,
		SAPLING,
		WISTERIA,
		JUNGLE_TREE,
		BARE_TREE,
		HAUNTED_TREE,
		MAGIC_TREE,
		DOOR_TREE,
		OAK_TREEHOUSE,
		TREE_STUMP,
		HOLLOW_LOG,
		SWING_TREE,
		DRAGON_TREE,
		STRUCK_TREE,
	],
};
