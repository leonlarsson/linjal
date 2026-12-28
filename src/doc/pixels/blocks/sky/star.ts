import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STAR: IBlockRecipe = {
	id: "star",
	name: "Star",
	tags: "sky night twinkle sparkle",
	floats: true,
	lamp: { at: [0, 5], reach: 16 },
	parts: [
		{
			part: "pixels",
			of: "light",
			glows: true,
			rows: [
				"....5....",
				"....6....",
				"....7....",
				"...676...",
				"567777765",
				"...676...",
				"....7....",
				"....6....",
				"....5....",
			],
		},
	],
};
