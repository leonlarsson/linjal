import { type IBlockGroup } from "../block/recipe";

import { ARCH } from "./building/arch";
import { AWNING } from "./building/awning";
import { BALCONY } from "./building/balcony";
import { BEAM } from "./building/beam";
import { BRIDGE_STONE } from "./building/bridgeStone";
import { BRIDGE_WOOD } from "./building/bridgeWood";
import { CHIMNEY_BRICK } from "./building/chimneyBrick";
import { CHIMNEY_PIPE } from "./building/chimneyPipe";
import { CHIMNEY_STONE } from "./building/chimneyStone";
import { COLUMN } from "./building/column";
import { COLUMN_BROKEN } from "./building/columnBroken";
import { DOOR_ARCHED } from "./building/doorArched";
import { DOOR_DOUBLE } from "./building/doorDouble";
import { DOOR_GARAGE } from "./building/doorGarage";
import { DOOR_SHOP } from "./building/doorShop";
import { DORMER } from "./building/dormer";
import { DORMER_WHITE } from "./building/dormerWhite";
import { FENCE_IRON } from "./building/fenceIron";
import { FENCE_PICKET } from "./building/fencePicket";
import { FENCE_RAIL } from "./building/fenceRail";
import { FENCE_ROPE } from "./building/fenceRope";
import { FENCE_STONE } from "./building/fenceStone";
import { GARDEN_GATE } from "./building/gardenGate";
import { GUTTER } from "./building/gutter";
import { HANGING_SIGN } from "./building/hangingSign";
import { IRON_GATE } from "./building/ironGate";
import { LADDER } from "./building/ladder";
import { PIER } from "./building/pier";
import { PLATFORM_GRASS } from "./building/platformGrass";
import { PLATFORM_METAL } from "./building/platformMetal";
import { PLATFORM_STONE } from "./building/platformStone";
import { PLATFORM_WOOD } from "./building/platformWood";
import { ROOF_CONE } from "./building/roofCone";
import { ROOF_DOME } from "./building/roofDome";
import { ROOF_FLAT } from "./building/roofFlat";
import { ROOF_GABLE } from "./building/roofGable";
import { ROOF_LONG } from "./building/roofLong";
import { ROOF_SLANTED } from "./building/roofSlanted";
import { SCAFFOLDING } from "./building/scaffolding";
import { STAIRS_FRONT } from "./building/stairsFront";
import { STAIRS_SIDE } from "./building/stairsSide";
import { STAIRS_WOOD } from "./building/stairsWood";
import { WALL_BRICK } from "./building/wallBrick";
import { WALL_CORNER } from "./building/wallCorner";
import { WALL_LOGS } from "./building/wallLogs";
import { WALL_PLANKS } from "./building/wallPlanks";
import { WALL_PLASTER } from "./building/wallPlaster";
import { WALL_STONE } from "./building/wallStone";
import { WALL_TIMBERED } from "./building/wallTimbered";
import { WEATHER_VANE } from "./building/weatherVane";
import { WINDOW_ARCHED } from "./building/windowArched";
import { WINDOW_DARK } from "./building/windowDark";
import { WINDOW_FLOWERS } from "./building/windowFlowers";
import { WINDOW_LIT } from "./building/windowLit";
import { WINDOW_ROUND } from "./building/windowRound";
import { WINDOW_SHOP } from "./building/windowShop";
import { WINDOW_SHUTTERED } from "./building/windowShuttered";
import { WINDOW_SMALL } from "./building/windowSmall";
import { WINDOW_TALL } from "./building/windowTall";
import { OPENINGS } from "./openings";

export const BUILDING: IBlockGroup = {
	id: "building",
	name: "Building parts",
	blocks: [
		WALL_BRICK,
		WALL_STONE,
		WALL_PLANKS,
		WALL_LOGS,
		WALL_TIMBERED,
		WALL_PLASTER,
		WALL_CORNER,
		WINDOW_SMALL,
		WINDOW_TALL,
		DORMER_WHITE,
		WINDOW_LIT,
		WINDOW_DARK,
		WINDOW_ARCHED,
		WINDOW_SHUTTERED,
		WINDOW_ROUND,
		WINDOW_FLOWERS,
		WINDOW_SHOP,

		...OPENINGS,
		DOOR_ARCHED,
		DOOR_DOUBLE,
		DOOR_SHOP,
		DOOR_GARAGE,
		ROOF_GABLE,
		ROOF_LONG,
		ROOF_FLAT,
		ROOF_SLANTED,
		ROOF_DOME,
		ROOF_CONE,
		DORMER,
		CHIMNEY_BRICK,
		CHIMNEY_STONE,
		CHIMNEY_PIPE,
		STAIRS_SIDE,
		STAIRS_WOOD,
		STAIRS_FRONT,
		LADDER,
		BALCONY,
		COLUMN,
		COLUMN_BROKEN,
		ARCH,
		BEAM,
		AWNING,
		FENCE_PICKET,
		FENCE_RAIL,
		FENCE_IRON,
		FENCE_STONE,
		FENCE_ROPE,
		GARDEN_GATE,
		IRON_GATE,
		HANGING_SIGN,
		WEATHER_VANE,
		GUTTER,
		BRIDGE_WOOD,
		BRIDGE_STONE,
		PIER,
		SCAFFOLDING,
		PLATFORM_WOOD,
		PLATFORM_STONE,
		PLATFORM_GRASS,
		PLATFORM_METAL,
	],
};
