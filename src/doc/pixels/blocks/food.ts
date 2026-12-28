import { type IBlockGroup } from "../block/recipe";

import { APPLE } from "./food/apple";
import { BANANA } from "./food/banana";
import { BEER_MUG } from "./food/beerMug";
import { BIRTHDAY_CAKE } from "./food/birthdayCake";
import { BREAD } from "./food/bread";
import { BREAD_SLICE } from "./food/breadSlice";
import { BURGER } from "./food/burger";
import { BUTTON_MUSHROOM } from "./food/buttonMushroom";
import { CAKE_SLICE } from "./food/cakeSlice";
import { CANDY } from "./food/candy";
import { CARROT } from "./food/carrot";
import { CHEESE } from "./food/cheese";
import { CHERRIES } from "./food/cherries";
import { CHILI } from "./food/chili";
import { COFFEE_CUP } from "./food/coffeeCup";
import { COOKIE } from "./food/cookie";
import { CORN } from "./food/corn";
import { CROISSANT } from "./food/croissant";
import { CUPCAKE } from "./food/cupcake";
import { DONUT } from "./food/donut";
import { DRUMSTICK } from "./food/drumstick";
import { EGG } from "./food/egg";
import { EGGPLANT } from "./food/eggplant";
import { FISH_ON_PLATE } from "./food/fishOnPlate";
import { FRIED_EGG } from "./food/friedEgg";
import { FRIES } from "./food/fries";
import { GRAPES } from "./food/grapes";
import { HONEY_POT } from "./food/honeyPot";
import { HOT_DOG } from "./food/hotDog";
import { ICE_CREAM } from "./food/iceCream";
import { LEMON } from "./food/lemon";
import { LOLLIPOP } from "./food/lollipop";
import { MILK } from "./food/milk";
import { MUG } from "./food/mug";
import { ORANGE } from "./food/orange";
import { PEAR } from "./food/pear";
import { PIE } from "./food/pie";
import { PINEAPPLE } from "./food/pineapple";
import { PIZZA_SLICE } from "./food/pizzaSlice";
import { POPSICLE } from "./food/popsicle";
import { RAMEN } from "./food/ramen";
import { STEAK } from "./food/steak";
import { STRAWBERRY } from "./food/strawberry";
import { SUSHI } from "./food/sushi";
import { TEAPOT } from "./food/teapot";
import { TOMATO } from "./food/tomato";
import { WATERMELON_SLICE } from "./food/watermelonSlice";
import { WINE_BOTTLE } from "./food/wineBottle";
import { WINE_GLASS } from "./food/wineGlass";

export const FOOD: IBlockGroup = {
	id: "food",
	name: "Food",
	blocks: [
		APPLE,
		PEAR,
		CHERRIES,
		BANANA,
		GRAPES,
		WATERMELON_SLICE,
		ORANGE,
		LEMON,
		STRAWBERRY,
		PINEAPPLE,
		CARROT,
		TOMATO,
		CORN,
		EGGPLANT,
		CHILI,
		BUTTON_MUSHROOM,
		BREAD,
		BREAD_SLICE,
		CROISSANT,
		CHEESE,
		DRUMSTICK,
		STEAK,
		FISH_ON_PLATE,
		EGG,
		FRIED_EGG,
		BIRTHDAY_CAKE,
		CAKE_SLICE,
		CUPCAKE,
		DONUT,
		ICE_CREAM,
		POPSICLE,
		COOKIE,
		PIZZA_SLICE,
		BURGER,
		FRIES,
		HOT_DOG,
		SUSHI,
		RAMEN,
		COFFEE_CUP,
		MUG,
		BEER_MUG,
		WINE_BOTTLE,
		WINE_GLASS,
		HONEY_POT,
		CANDY,
		LOLLIPOP,
		PIE,
		TEAPOT,
		MILK,
	],
};
