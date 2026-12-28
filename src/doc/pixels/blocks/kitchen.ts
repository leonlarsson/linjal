import { type IBlockGroup, type IBlockRecipe } from "../block/recipe";

import { COOKING_POT } from "./kitchen/cookingPot";
import { DISH_RACK } from "./kitchen/dishRack";
import { FRIDGE } from "./kitchen/fridge";
import { FRUIT_BOWL } from "./kitchen/fruitBowl";
import { FRYING_PAN } from "./kitchen/fryingPan";
import { KETTLE } from "./kitchen/kettle";
import { SINK } from "./kitchen/kitchenSink";
import { STOVE } from "./kitchen/kitchenStove";
import { PLATE_STACK } from "./kitchen/plateStack";
import { SAUCEPAN } from "./kitchen/saucepan";
import { SOAP_BOTTLE } from "./kitchen/soapBottle";
import { STEAM_WISP } from "./kitchen/steamWisp";
import { TOASTER } from "./kitchen/toaster";
import { UTENSIL_JAR } from "./kitchen/utensilJar";
import { WOK } from "./kitchen/wok";

const SMALL_THINGS: readonly IBlockRecipe[] = [
	DISH_RACK,
	SOAP_BOTTLE,
	PLATE_STACK,
	UTENSIL_JAR,
	FRUIT_BOWL,
	TOASTER,
];

const POTS: readonly IBlockRecipe[] = [STEAM_WISP, SAUCEPAN, COOKING_POT, FRYING_PAN, WOK, KETTLE];

export const KITCHEN: IBlockGroup = {
	id: "kitchen",
	name: "Kitchen",
	blocks: [SINK, STOVE, FRIDGE, ...POTS, ...SMALL_THINGS],
};
