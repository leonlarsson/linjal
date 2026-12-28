import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { car } from "./vehicleParts";

export const CAR: IBlockRecipe = {
	id: "car",
	name: "Car",
	tags: "automobile drive road sedan",
	outline: 0.7,
	picks: { paint: "cloth|brick|light|leaf|water|stone" },
	parts: car("$paint"),
};
