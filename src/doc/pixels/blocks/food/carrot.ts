import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CARROT: IBlockRecipe = {
	id: "carrot",
	name: "Carrot",
	tags: "vegetable root orange",
	outline: 1.2,
	parts: [
		{ part: "bar", of: "leaf", shade: 4, from: [4, 10], to: [4, 17], thick: 2 },
		{ part: "bar", of: "leaf", shade: 5, from: [4, 10], to: [8, 15], thick: 2 },
		{ part: "bar", of: "leaf", shade: 4.4, from: [4, 10], to: [11, 11], thick: 2 },
		{ part: "bar", of: "light", shade: 1.2, from: [-7, 1], to: [4, 10], thick: 1, thin: 7 },
		{
			part: "pixels",
			at: [0, 4],
			of: "light",
			rows: ["....0..", ".0...00", "..0....", "0......"],
		},
	],
};
