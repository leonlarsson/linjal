import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RAMEN: IBlockRecipe = {
	id: "ramen",
	name: "Bowl of ramen",
	tags: "noodles soup japanese",
	outline: 1,
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [4, 9], to: [13, 18] },
		{ part: "bar", of: "wood", shade: 4.6, from: [6, 9], to: [15, 17] },
		{ part: "box", of: "pine", shade: 1, at: [-6, 10], size: [5, 6] },
		{ part: "ball", of: "light", shade: 4.6, at: [0, 10], size: [20, 7] },
		{
			part: "pixels",
			at: [0, 10],
			of: "light",
			rows: ["..3.33.3..", ".3.3..3.33", "3.3.33.3.."],
		},
		{ part: "ball", of: "stone", shade: 7, at: [4, 11.5], size: [7, 5] },
		{ part: "ball", of: "light", shade: 3, at: [4, 11.5], size: [4, 3] },
		{ part: "ball", of: "brick", shade: 3.6, at: [0, 10], size: [22, 18], keeps: "bottom" },
		{ part: "box", of: "stone", shade: 6, at: [0, 8], size: [20, 1] },
		{ part: "box", of: "brick", shade: 3, size: [8, 2] },
	],
};
