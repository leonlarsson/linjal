import { type IBlockGroup } from "../block/recipe";

import { AIRPLANE } from "./vehicles/airplane";
import { AIRSHIP } from "./vehicles/airship";
import { AMBULANCE } from "./vehicles/ambulance";
import { BICYCLE } from "./vehicles/bicycle";
import { BIPLANE } from "./vehicles/biplane";
import { BUS } from "./vehicles/bus";
import { CAR } from "./vehicles/car";
import { CARGO_TRUCK } from "./vehicles/cargoTruck";
import { COAL_WAGON } from "./vehicles/coalWagon";
import { COVERED_WAGON } from "./vehicles/coveredWagon";
import { FIRE_TRUCK } from "./vehicles/fireTruck";
import { FLYING_SAUCER } from "./vehicles/flyingSaucer";
import { HAND_CART } from "./vehicles/handCart";
import { HELICOPTER } from "./vehicles/helicopter";
import { HOT_AIR_BALLOON } from "./vehicles/hotAirBalloon";
import { MOTORBIKE } from "./vehicles/motorbike";
import { PASSENGER_CAR } from "./vehicles/passengerCar";
import { PICKUP } from "./vehicles/pickup";
import { RACE_CAR } from "./vehicles/raceCar";
import { RAFT } from "./vehicles/raft";
import { ROWING_BOAT } from "./vehicles/rowingBoat";
import { SAILING_BOAT } from "./vehicles/sailingBoat";
import { SCOOTER } from "./vehicles/scooter";
import { SPACE_ROCKET } from "./vehicles/spaceRocket";
import { STEAM_ENGINE } from "./vehicles/steamEngine";
import { STEAM_SHIP } from "./vehicles/steamShip";
import { SUBMARINE } from "./vehicles/submarine";
import { TAXI } from "./vehicles/taxi";
import { TRACTOR } from "./vehicles/tractor";
import { TRAM } from "./vehicles/tram";
import { TUGBOAT } from "./vehicles/tugboat";
import { VAN } from "./vehicles/van";

export const VEHICLES: IBlockGroup = {
	id: "vehicles",
	name: "Vehicles",
	blocks: [
		CAR,
		TAXI,
		RACE_CAR,
		VAN,
		AMBULANCE,
		PICKUP,
		CARGO_TRUCK,
		FIRE_TRUCK,
		BUS,
		TRAM,
		STEAM_ENGINE,
		PASSENGER_CAR,
		COAL_WAGON,
		BICYCLE,
		SCOOTER,
		MOTORBIKE,
		TRACTOR,
		HAND_CART,
		COVERED_WAGON,
		ROWING_BOAT,
		SAILING_BOAT,
		STEAM_SHIP,
		TUGBOAT,
		SUBMARINE,
		RAFT,
		HOT_AIR_BALLOON,
		AIRSHIP,
		AIRPLANE,
		BIPLANE,
		HELICOPTER,
		SPACE_ROCKET,
		FLYING_SAUCER,
	],
};
