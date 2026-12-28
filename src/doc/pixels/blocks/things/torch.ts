import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TORCH: IBlockRecipe = {
	id: "torch",
	name: "Torch",
	tags: "fire light flame",
	outline: 0.8,
	lamp: { at: [0, 14], reach: 44 },
	parts: [
		{ part: "tube", of: "wood", shade: 4, size: [2, 10], top: 4 },
		{ part: "tube", of: "metal", shade: 3, at: [0, 8], size: [5, 3], top: 7 },
		{ part: "flame", at: [0, 10], size: [8, 13] },
	],
};
