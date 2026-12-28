import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COOKIE: IBlockRecipe = {
	id: "cookie",
	name: "Cookie",
	tags: "biscuit chocolate chip",
	outline: 1.2,
	parts: [
		{ part: "ball", of: "wood", shade: 5, at: [0, 7], size: [15, 14] },
		{
			part: "pixels",
			at: [0, 2],
			of: "wood",
			rows: [
				".....11...",
				"11...1....",
				".1......11",
				"....1.....",
				"...11..1..",
				".1........",
				".11...11..",
			],
		},
	],
};
