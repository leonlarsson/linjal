import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FISH_ON_PLATE: IBlockRecipe = {
	id: "fish-on-plate",
	name: "Fish on a plate",
	tags: "dinner grilled lemon",
	outline: 0.9,
	parts: [
		{ part: "ball", of: "stone", shade: 6.4, at: [0, 3.5], size: [28, 7] },
		{ part: "ball", of: "stone", shade: 5, at: [0, 4], size: [22, 4] },
		{
			part: "shape",
			of: "water",
			shade: 3,
			points: [
				[5, 7],
				[13, 12],
				[11, 7],
				[13, 3],
			],
		},
		{ part: "ball", of: "water", shade: 3.4, at: [-2, 7], size: [18, 9] },
		{
			part: "pixels",
			at: [-2, 4],
			of: "water",
			rows: ["...1......", "0..1.6..6.", "...1..6..6", "..11.6..6."],
		},
		{ part: "ball", of: "light", shade: 5, at: [6, 3], size: [6, 5] },
	],
};
