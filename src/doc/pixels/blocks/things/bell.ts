import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BELL: IBlockRecipe = {
	id: "bell",
	name: "Bell",
	tags: "ring gold alarm christmas",
	outline: 1.2,
	parts: [
		{ part: "ball", of: "light", shade: 2.4, at: [0, 2], size: [5, 5] },
		{ part: "tube", of: "light", shade: 4.4, at: [0, 4], size: [12, 10], top: 6, bulge: 1.4 },
		{ part: "box", of: "light", shade: 4.8, at: [0, 3], size: [16, 2] },
		{
			part: "pixels",
			at: [0, 13],
			of: "bloom",
			rows: [".44....55.", "4444..5555", "4444455555", ".44.45.55.", "...4..5..."],
		},
	],
};
