import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SNOWY_BOULDER: IBlockRecipe = {
	id: "snowy-boulder",
	name: "Snowy boulder",
	tags: "rock stone winter snow",
	parts: [
		{ part: "rock", shade: 3, size: [[24, 28], 17], moss: "sky" },
		{ part: "ball", of: "sky", shade: 5.8, at: [[-1, 1], 14], size: [21, 9] },
		{ part: "ball", of: "sky", shade: 5.8, at: [[-8, -4], 12.5], size: [9, 6] },
		{ part: "ball", of: "sky", shade: 5.8, at: [[5, 8], 12], size: [8, 7] },
		{ part: "ball", of: "sky", shade: 5.6, at: [[-9, 9], 0], size: [24, 7], keeps: "top" },
	],
};
