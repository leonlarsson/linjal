import { type IBlockGroup } from "../block/recipe";

import { FURNITURE } from "./furniture";
import { AQUARIUM } from "./home/aquarium";
import { ARMCHAIR } from "./home/armchair";
import { BATHTUB } from "./home/bathtub";
import { BENCH } from "./home/bench";
import { BIRD_CAGE } from "./home/birdCage";
import { BOOKCASE } from "./home/bookcase";
import { BOOK_SHELF } from "./home/bookShelf";
import { BUNK_BED } from "./home/bunkBed";
import { CACTUS_IN_POT } from "./home/cactusInPot";
import { CANDLE } from "./home/candle";
import { CHANDELIER } from "./home/chandelier";
import { COMPUTER } from "./home/computer";
import { CRIB } from "./home/crib";
import { CURTAINS } from "./home/curtains";
import { DESK } from "./home/desk";
import { DRAWERS } from "./home/drawers";
import { FIREPLACE } from "./home/fireplace";
import { FLOWER_VASE } from "./home/flowerVase";
import { GRAMOPHONE } from "./home/gramophone";
import { GRANDFATHER_CLOCK } from "./home/grandfatherClock";
import { GUITAR } from "./home/guitar";
import { HOUSEPLANT } from "./home/houseplant";
import { IRON_STOVE } from "./home/ironStove";
import { LAID_TABLE } from "./home/laidTable";
import { LAUNDRY_LINE } from "./home/laundryLine";
import { MANTEL_CLOCK } from "./home/mantelClock";
import { MIRROR } from "./home/mirror";
import { PAINTING } from "./home/painting";
import { PALM_IN_POT } from "./home/palmInPot";
import { PIANO } from "./home/piano";
import { PORTRAIT } from "./home/portrait";
import { RADIO } from "./home/radio";
import { ROCKING_CHAIR } from "./home/rockingChair";
import { ROW_OF_BOOKS } from "./home/rowOfBooks";
import { RUG } from "./home/rug";
import { SEWING_MACHINE } from "./home/sewingMachine";
import { STOOL } from "./home/stool";
import { TELEPHONE } from "./home/telephone";
import { TELEVISION } from "./home/television";
import { TOILET } from "./home/toilet";
import { WALL_CLOCK } from "./home/wallClock";
import { WARDROBE } from "./home/wardrobe";
import { WASH_BASIN } from "./home/washBasin";
import { WASHING_MACHINE } from "./home/washingMachine";

export const HOME: IBlockGroup = {
	id: "home",
	name: "At home",
	blocks: [
		...FURNITURE,
		ARMCHAIR,
		STOOL,
		BENCH,
		LAID_TABLE,
		DESK,
		BUNK_BED,
		CRIB,
		WARDROBE,
		DRAWERS,
		BOOKCASE,
		ROW_OF_BOOKS,
		BOOK_SHELF,
		CANDLE,
		CHANDELIER,
		RUG,
		FIREPLACE,
		MANTEL_CLOCK,
		IRON_STOVE,
		BATHTUB,
		TOILET,
		WASH_BASIN,
		MIRROR,
		WALL_CLOCK,
		GRANDFATHER_CLOCK,
		PIANO,
		GUITAR,
		TELEVISION,
		COMPUTER,
		RADIO,
		HOUSEPLANT,
		PALM_IN_POT,
		CACTUS_IN_POT,
		PAINTING,
		PORTRAIT,
		CURTAINS,
		AQUARIUM,
		BIRD_CAGE,
		SEWING_MACHINE,
		WASHING_MACHINE,
		LAUNDRY_LINE,
		ROCKING_CHAIR,
		FLOWER_VASE,
		GRAMOPHONE,
		TELEPHONE,
	],
};
