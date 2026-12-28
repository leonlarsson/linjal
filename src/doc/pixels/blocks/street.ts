import { type IBlockGroup } from "../block/recipe";

import { AIR_CONDITIONER } from "./street/airConditioner";
import { BICYCLE_RACK } from "./street/bicycleRack";
import { BILLBOARD } from "./street/billboard";
import { BUS_STOP } from "./street/busStop";
import { CAFE_TABLE } from "./street/cafeTable";
import { CAMPFIRE } from "./street/campfire";
import { FIRE_HYDRANT } from "./street/fireHydrant";
import { FLOWER_BOX } from "./street/flowerBox";
import { FOOD_CART } from "./street/foodCart";
import { FOUNTAIN } from "./street/fountain";
import { GARDEN_MAILBOX } from "./street/gardenMailbox";
import { GAS_LAMP } from "./street/gasLamp";
import { HANGING_WIRES } from "./street/hangingWires";
import { MANHOLE } from "./street/manhole";
import { MARKET_STALL } from "./street/marketStall";
import { NEON_SIGN } from "./street/neonSign";
import { NEWSPAPER_BOX } from "./street/newspaperBox";
import { NEWSSTAND } from "./street/newsstand";
import { OPEN_MANHOLE } from "./street/openManhole";
import { PARK_BENCH } from "./street/parkBench";
import { PARKING_METER } from "./street/parkingMeter";
import { PHONE_BOOTH } from "./street/phoneBooth";
import { PLINTH_STATUE } from "./street/plinthStatue";
import { POWER_POLE } from "./street/powerPole";
import { RAILWAY_SIGNAL } from "./street/railwaySignal";
import { RAILWAY_TRACK } from "./street/railwayTrack";
import { ROAD_BARRIER } from "./street/roadBarrier";
import { ROAD_SIGN } from "./street/roadSign";
import { ROOF_ANTENNA } from "./street/roofAntenna";
import { SATELLITE_DISH } from "./street/satelliteDish";
import { SIGNPOST } from "./street/signpost";
import { STATION_CLOCK } from "./street/stationClock";
import { STOP_SIGN } from "./street/stopSign";
import { STREET_BIN } from "./street/streetBin";
import { STREET_LAMP } from "./street/streetLamp";
import { STREET_MAILBOX } from "./street/streetMailbox";
import { TRAFFIC_CONE } from "./street/trafficCone";
import { TRAFFIC_LIGHT } from "./street/trafficLight";
import { TRASH_CAN } from "./street/trashCan";
import { VENDING_MACHINE } from "./street/vendingMachine";
import { VILLAGE_WELL } from "./street/villageWell";
import { WATER_TOWER } from "./street/waterTower";

export const STREET: IBlockGroup = {
	id: "street",
	name: "Street",
	blocks: [
		STREET_LAMP,
		GAS_LAMP,
		TRAFFIC_LIGHT,
		STOP_SIGN,
		SIGNPOST,
		ROAD_SIGN,
		BILLBOARD,
		NEON_SIGN,
		PARK_BENCH,
		STREET_BIN,
		TRASH_CAN,
		STREET_MAILBOX,
		GARDEN_MAILBOX,
		FIRE_HYDRANT,
		PHONE_BOOTH,
		BUS_STOP,
		PARKING_METER,
		MANHOLE,
		OPEN_MANHOLE,
		TRAFFIC_CONE,
		ROAD_BARRIER,
		POWER_POLE,
		HANGING_WIRES,
		ROOF_ANTENNA,
		SATELLITE_DISH,
		WATER_TOWER,
		AIR_CONDITIONER,
		VENDING_MACHINE,
		MARKET_STALL,
		FOOD_CART,
		CAFE_TABLE,
		FOUNTAIN,
		VILLAGE_WELL,
		PLINTH_STATUE,
		FLOWER_BOX,
		NEWSSTAND,
		NEWSPAPER_BOX,
		BICYCLE_RACK,
		CAMPFIRE,
		RAILWAY_TRACK,
		RAILWAY_SIGNAL,
		STATION_CLOCK,
	],
};
