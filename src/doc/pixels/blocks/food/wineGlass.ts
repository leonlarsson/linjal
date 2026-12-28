import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINE_GLASS: IBlockRecipe = {
	id: "wine-glass",
	name: "Glass of wine",
	tags: "drink red",
	outline: 0.8,
	parts: [
		{ part: "ball", of: "sky", shade: 5, at: [0, 1.5], size: [10, 3] },
		{ part: "box", of: "sky", shade: 5.6, at: [0, 2], size: [2, 7] },
		{ part: "tube", of: "sky", shade: 5, at: [0, 11], size: [11, 6], top: 9 },
		{ part: "ball", of: "bloom", shade: 2.6, at: [0, 12], size: [11, 9], keeps: "bottom" },
		{ part: "box", of: "bloom", shade: 4.4, at: [0, 12], size: [9, 1] },
		{ part: "pixels", at: [3, 12], of: "sky", rows: ["7", "7", "7"] },
	],
};
