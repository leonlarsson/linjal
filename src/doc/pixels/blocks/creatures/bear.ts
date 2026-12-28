import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { bear } from "./creatureParts";

export const BEAR: IBlockRecipe = {
	id: "bear",
	name: "Bear",
	tags: "animal forest brown grizzly",
	outline: 0.5,
	picks: { coat: "wood|earth|wood" },
	parts: bear("$coat", 3),
};
