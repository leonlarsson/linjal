import { type IBlockGroup } from "../block/recipe";

import { AGAVE } from "./plants/agave";
import { BARREL_CACTUS } from "./plants/barrelCactus";
import { BERRY_BUSH } from "./plants/berryBush";
import { BLUEBELLS } from "./plants/bluebells";
import { BLUEBERRY_BUSH } from "./plants/blueberryBush";
import { BROWN_MUSHROOMS } from "./plants/brownMushrooms";
import { BUSH } from "./plants/bush";
import { CABBAGE_PLANT } from "./plants/cabbagePlant";
import { CARROT_BED } from "./plants/carrotBed";
import { CATTAILS } from "./plants/cattails";
import { CLOVER } from "./plants/clover";
import { CORAL } from "./plants/coral";
import { CORAL_REEF } from "./plants/coralReef";
import { CORN_STALK } from "./plants/cornStalk";
import { DAFFODILS } from "./plants/daffodils";
import { DAISIES } from "./plants/daisies";
import { DANDELIONS } from "./plants/dandelions";
import { FERN } from "./plants/fern";
import { FLYTRAP } from "./plants/flytrap";
import { GLOWING_MUSHROOMS } from "./plants/glowingMushrooms";
import { GRAPE_VINE } from "./plants/grapeVine";
import { GRASS_TUFT } from "./plants/grassTuft";
import { HANGING_BASKET } from "./plants/hangingBasket";
import { HANGING_VINES } from "./plants/hangingVines";
import { HEDGE } from "./plants/hedge";
import { HEDGE_ARCH } from "./plants/hedgeArch";
import { HYDRANGEA } from "./plants/hydrangea";
import { IVY_PATCH } from "./plants/ivyPatch";
import { LAVENDER } from "./plants/lavender";
import { LEAFY_POT_PLANT } from "./plants/leafyPotPlant";
import { LILY_PADS } from "./plants/lilyPads";
import { PAMPAS_GRASS } from "./plants/pampasGrass";
import { POPPIES } from "./plants/poppies";
import { POTTED_CACTUS } from "./plants/pottedCactus";
import { POTTED_FLOWER } from "./plants/pottedFlower";
import { PRICKLY_PEAR } from "./plants/pricklyPear";
import { PUMPKIN_VINE } from "./plants/pumpkinVine";
import { REEDS } from "./plants/reeds";
import { ROSE } from "./plants/rose";
import { ROSE_BUSH } from "./plants/roseBush";
import { SAGUARO } from "./plants/saguaro";
import { SEAWEED } from "./plants/seaweed";
import { STRAWBERRY_PLANT } from "./plants/strawberryPlant";
import { SUCCULENT } from "./plants/succulent";
import { SUNFLOWER } from "./plants/sunflower";
import { TALL_GRASS } from "./plants/tallGrass";
import { TALL_MUSHROOM } from "./plants/tallMushroom";
import { THISTLE } from "./plants/thistle";
import { TOADSTOOL } from "./plants/toadstool";
import { TOMATO_PLANT } from "./plants/tomatoPlant";
import { TUBE_CORAL } from "./plants/tubeCoral";
import { TULIPS } from "./plants/tulips";
import { TUMBLEWEED } from "./plants/tumbleweed";
import { WHEAT } from "./plants/wheat";
import { WILDFLOWERS } from "./plants/wildflowers";

export const PLANTS: IBlockGroup = {
	id: "plants",
	name: "Plants",
	blocks: [
		DAISIES,
		TULIPS,
		ROSE,
		ROSE_BUSH,
		SUNFLOWER,
		POPPIES,
		LAVENDER,
		BLUEBELLS,
		DAFFODILS,
		DANDELIONS,
		WILDFLOWERS,
		BUSH,
		BERRY_BUSH,
		BLUEBERRY_BUSH,
		HYDRANGEA,
		FERN,
		GRASS_TUFT,
		TALL_GRASS,
		PAMPAS_GRASS,
		REEDS,
		CATTAILS,
		LILY_PADS,
		TOADSTOOL,
		BROWN_MUSHROOMS,
		TALL_MUSHROOM,
		GLOWING_MUSHROOMS,
		SAGUARO,
		BARREL_CACTUS,
		PRICKLY_PEAR,
		POTTED_CACTUS,
		AGAVE,
		SUCCULENT,
		IVY_PATCH,
		HANGING_VINES,
		WHEAT,
		CORN_STALK,
		PUMPKIN_VINE,
		CABBAGE_PLANT,
		CARROT_BED,
		TOMATO_PLANT,
		STRAWBERRY_PLANT,
		GRAPE_VINE,
		SEAWEED,
		CORAL,
		TUBE_CORAL,
		CORAL_REEF,
		CLOVER,
		THISTLE,
		HEDGE,
		HEDGE_ARCH,
		LEAFY_POT_PLANT,
		POTTED_FLOWER,
		HANGING_BASKET,
		FLYTRAP,
		TUMBLEWEED,
	],
};
