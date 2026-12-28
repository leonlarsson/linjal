import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POISON: IBlockRecipe = {
	id: "poison",
	name: "Poison",
	tags: "skull green bottle danger",
	outline: 1,
	parts: [
		{ part: "tube", of: "leaf", shade: 3, size: [13, 12] },
		{ part: "tube", of: "leaf", shade: 3, at: [0, 12], size: [13, 2], top: 5 },
		{ part: "tube", of: "leaf", shade: 3, at: [0, 14], size: [5, 2] },
		{ part: "tube", of: "wood", shade: 4.4, at: [0, 16], size: [4, 3] },
		{
			part: "pixels",
			at: [0, 2],
			of: "stone",
			rows: [".6666.", "666666", "600600", "600600", "666066", ".6666.", ".6.6.6"],
		},
	],
};
