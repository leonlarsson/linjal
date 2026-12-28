import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SACK: IBlockRecipe = {
	id: "sack",
	name: "Sack",
	tags: "bag flour grain potato",
	outline: 0.9,
	parts: [
		{
			part: "tube",
			of: "sand",
			shade: 3.8,
			texture: "woven",
			size: [13, 14],
			top: 7,
			bulge: 2,
		},
		{ part: "tube", of: "sand", shade: 4.4, at: [0, 14], size: [6, 4], top: 11 },
		{ part: "box", of: "wood", shade: 3, at: [0, 13], size: [8, 2] },
		{
			part: "pixels",
			at: [0, 4],
			of: "wood",
			rows: [".2.2.", "2.2.2", ".222.", "..2..", "..2.."],
		},
	],
};
