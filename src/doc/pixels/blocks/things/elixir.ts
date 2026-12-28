import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ELIXIR: IBlockRecipe = {
	id: "elixir",
	name: "Elixir",
	tags: "gold potion bottle luck",
	outline: 1,
	lamp: { at: [0, 6], reach: 14 },
	parts: [
		{ part: "tube", of: "sky", shade: 5.4, size: [6, 14], top: 4, bulge: 3 },
		{
			part: "tube",
			of: "light",
			shade: 4.6,
			at: [0, 1],
			size: [5, 9],
			bulge: 2.6,
			glows: true,
		},
		{ part: "tube", of: "light", shade: 3.4, at: [0, 13], size: [6, 2] },
		{ part: "ball", of: "bloom", shade: 4, at: [0, 17], size: [4, 4] },
		{
			part: "pixels",
			at: [0, 3],
			of: "stone",
			glows: true,
			rows: ["..7.", ".777", "..7.", "7..."],
		},
	],
};
