import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const COAL_WAGON: IBlockRecipe = {
	id: "coal-wagon",
	name: "Coal wagon",
	tags: "train freight cargo mine rail",
	outline: 0.6,
	parts: [
		{ part: "rock", of: "metal", shade: 2, at: [-7, 18], size: [20, 12] },
		{ part: "rock", of: "metal", shade: 2, at: [8, 18], size: [18, 10] },
		{ part: "box", texture: "planks", shade: 3.6, at: [0, 7], size: [38, 14] },
		{
			part: "box",
			of: "metal",
			shade: 3,
			at: [-12, 7],
			size: [2, 14],
			repeat: { times: 3, by: [12, 0] },
		},
		{ part: "box", of: "metal", shade: 3.4, at: [0, 20], size: [40, 2] },
		{ part: "box", of: "metal", shade: 2, at: [0, 5], size: [46, 3] },
		...wheel(-12, 9, "metal", 0),
		...wheel(12, 9, "metal", 0),
	],
};
