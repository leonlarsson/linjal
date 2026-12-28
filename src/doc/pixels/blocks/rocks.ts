import { type IBlockGroup } from "../block/recipe";

import { BOULDER } from "./rocks/boulder";
import { CAIRN } from "./rocks/cairn";
import { CAVE_MOUTH } from "./rocks/caveMouth";
import { CLIFF_PIECE } from "./rocks/cliffPiece";
import { COAL_ORE } from "./rocks/coalOre";
import { COPPER_ORE } from "./rocks/copperOre";
import { CRYSTAL_AMBER } from "./rocks/crystalAmber";
import { CRYSTAL_BLUE } from "./rocks/crystalBlue";
import { CRYSTAL_GREEN } from "./rocks/crystalGreen";
import { CRYSTAL_PINK } from "./rocks/crystalPink";
import { DIRT_MOUND } from "./rocks/dirtMound";
import { FLOATING_ISLAND } from "./rocks/floatingIsland";
import { FOSSIL } from "./rocks/fossil";
import { GEM_ORE } from "./rocks/gemOre";
import { GEODE } from "./rocks/geode";
import { GEYSER } from "./rocks/geyser";
import { GOLD_ORE } from "./rocks/goldOre";
import { HILL } from "./rocks/hill";
import { HOT_SPRING } from "./rocks/hotSpring";
import { ICE_BLOCK } from "./rocks/iceBlock";
import { ICEBERG } from "./rocks/iceberg";
import { ICICLES } from "./rocks/icicles";
import { IRON_ORE } from "./rocks/ironOre";
import { ISLAND } from "./rocks/island";
import { LAVA_POOL } from "./rocks/lavaPool";
import { MESA } from "./rocks/mesa";
import { MOLEHILL } from "./rocks/molehill";
import { MOSSY_BOULDER } from "./rocks/mossyBoulder";
import { MOUNTAIN } from "./rocks/mountain";
import { MOUNTAIN_RANGE } from "./rocks/mountainRange";
import { PEBBLES } from "./rocks/pebbles";
import { POND } from "./rocks/pond";
import { PUDDLE } from "./rocks/puddle";
import { ROCK_ARCH } from "./rocks/rockArch";
import { ROCK_PILE } from "./rocks/rockPile";
import { SAND_DUNE } from "./rocks/sandDune";
import { SNOW_HEAP } from "./rocks/snowHeap";
import { SNOWY_BOULDER } from "./rocks/snowyBoulder";
import { STALACTITES } from "./rocks/stalactites";
import { STALAGMITES } from "./rocks/stalagmites";
import { STANDING_STONE } from "./rocks/standingStone";
import { STEPPING_STONES } from "./rocks/steppingStones";
import { STONE_GATE } from "./rocks/stoneGate";
import { STONE_SLAB } from "./rocks/stoneSlab";
import { VOLCANO } from "./rocks/volcano";
import { WATERFALL } from "./rocks/waterfall";

export const ROCKS: IBlockGroup = {
	id: "rocks",
	name: "Rocks and land",
	blocks: [
		BOULDER,
		MOSSY_BOULDER,
		SNOWY_BOULDER,
		PEBBLES,
		ROCK_PILE,
		STONE_SLAB,
		STEPPING_STONES,
		STANDING_STONE,
		STONE_GATE,
		CAIRN,
		ROCK_ARCH,
		STALAGMITES,
		STALACTITES,
		CRYSTAL_BLUE,
		CRYSTAL_PINK,
		CRYSTAL_GREEN,
		GEODE,
		COAL_ORE,
		IRON_ORE,
		COPPER_ORE,
		GOLD_ORE,
		GEM_ORE,
		CLIFF_PIECE,
		WATERFALL,
		PUDDLE,
		POND,
		HOT_SPRING,
		ICE_BLOCK,
		ICEBERG,
		ICICLES,
		SNOW_HEAP,
		SAND_DUNE,
		DIRT_MOUND,
		MOLEHILL,
		VOLCANO,
		MOUNTAIN,
		MOUNTAIN_RANGE,
		MESA,
		HILL,
		ISLAND,
		FLOATING_ISLAND,
		CAVE_MOUTH,
		GEYSER,
		LAVA_POOL,
		FOSSIL,
		CRYSTAL_AMBER,
	],
};
