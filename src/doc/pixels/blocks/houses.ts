import { type IBlockGroup } from "../block/recipe";

import { ADOBE_HOUSE } from "./houses/adobeHouse";
import { APARTMENT_BLOCK } from "./houses/apartmentBlock";
import { BARN } from "./houses/barn";
import { CASTLE_KEEP } from "./houses/castleKeep";
import { CHURCH } from "./houses/church";
import { COTTAGE } from "./houses/cottage";
import { FACTORY } from "./houses/factory";
import { FARMHOUSE } from "./houses/farmhouse";
import { FLAT_FLOOR } from "./houses/flatFloor";
import { FORGE } from "./houses/forge";
import { GAZEBO } from "./houses/gazebo";
import { GREENHOUSE } from "./houses/greenhouse";
import { IGLOO } from "./houses/igloo";
import { INN } from "./houses/inn";
import { LIGHTHOUSE } from "./houses/lighthouse";
import { LOG_CABIN } from "./houses/logCabin";
import { MUSHROOM_HOUSE } from "./houses/mushroomHouse";
import { NARROW_HOUSE } from "./houses/narrowHouse";
import { OBSERVATORY } from "./houses/observatory";
import { OUTHOUSE } from "./houses/outhouse";
import { PAGODA } from "./houses/pagoda";
import { PAGODA_FLOOR } from "./houses/pagodaFloor";
import { PYRAMID } from "./houses/pyramid";
import { RUINED_HOUSE } from "./houses/ruinedHouse";
import { SHOP } from "./houses/shop";
import { SILO } from "./houses/silo";
import { SKYSCRAPER } from "./houses/skyscraper";
import { STILT_HUT } from "./houses/stiltHut";
import { STONE_TOWER } from "./houses/stoneTower";
import { TEMPLE } from "./houses/temple";
import { TENT } from "./houses/tent";
import { TIMBERED_HOUSE } from "./houses/timberedHouse";
import { TOWN_HOUSE } from "./houses/townHouse";
import { TREETOP_HOUSE } from "./houses/treetopHouse";
import { WATER_MILL } from "./houses/waterMill";
import { WINDMILL } from "./houses/windmill";
import { WIZARD_TOWER } from "./houses/wizardTower";
import { YURT } from "./houses/yurt";

export const HOUSES: IBlockGroup = {
	id: "houses",
	name: "Buildings",
	blocks: [
		COTTAGE,
		TIMBERED_HOUSE,
		TOWN_HOUSE,
		NARROW_HOUSE,
		FARMHOUSE,
		BARN,
		SILO,
		LOG_CABIN,
		STONE_TOWER,
		WINDMILL,
		LIGHTHOUSE,
		CHURCH,
		CASTLE_KEEP,
		WIZARD_TOWER,
		TREETOP_HOUSE,
		IGLOO,
		TENT,
		YURT,
		STILT_HUT,
		ADOBE_HOUSE,
		TEMPLE,
		PAGODA,
		GREENHOUSE,
		SHOP,
		INN,
		FORGE,
		WATER_MILL,
		SKYSCRAPER,
		APARTMENT_BLOCK,
		FACTORY,
		OBSERVATORY,
		RUINED_HOUSE,
		MUSHROOM_HOUSE,
		GAZEBO,
		PYRAMID,
		OUTHOUSE,
		FLAT_FLOOR,
		PAGODA_FLOOR,
	],
};
