import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const EGG: IBlockRecipe = {
	id: "egg",
	name: "Egg",
	tags: "boiled hen",
	outline: 1.2,
	parts: [
		{ part: "tube", of: "sand", shade: 5.4, at: [0, 5], size: [10, 8], top: 3, bulge: 1.4 },
		{ part: "ball", of: "sand", shade: 5.4, at: [0, 5], size: [10, 10], keeps: "bottom" },
	],
};
