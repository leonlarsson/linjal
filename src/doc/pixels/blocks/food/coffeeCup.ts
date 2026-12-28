import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COFFEE_CUP: IBlockRecipe = {
	id: "coffee-cup",
	name: "Cup of coffee",
	tags: "tea espresso saucer hot",
	outline: 0.9,
	parts: [
		{ part: "ball", of: "stone", shade: 5.6, at: [0, 2], size: [20, 4] },
		{ part: "ring", of: "stone", shade: 5.6, at: [7, 7.5], size: [7, 7], thick: 2 },
		{ part: "tube", of: "stone", shade: 6, at: [0, 2], size: [8, 9], top: 13, bulge: 1 },
		{ part: "ball", of: "wood", shade: 1.6, at: [0, 11], size: [12, 3] },
		{
			part: "pixels",
			at: [0, 13],
			of: "sky",
			glows: true,
			rows: [".6...", "6...6", "6..6.", ".6.6.", ".6..6", "6...."],
		},
	],
};
