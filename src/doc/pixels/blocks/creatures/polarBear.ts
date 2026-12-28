import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { bear } from "./creatureParts";

export const POLAR_BEAR: IBlockRecipe = {
	id: "polar-bear",
	name: "Polar bear",
	tags: "animal arctic white winter ice",
	outline: 0.5,
	parts: bear("stone", 5.8),
};
