import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SHOVEL: IBlockRecipe = {
	id: "shovel",
	name: "Shovel",
	tags: "dig spade garden tool",
	outline: 1.2,
	parts: [
		{ part: "bar", of: "wood", shade: 4.4, from: [0, 8], to: [0, 20], thick: 2 },
		{ part: "box", of: "wood", shade: 4.8, at: [0, 19], size: [8, 3], round: 1 },
		{
			part: "pixels",
			of: "metal",
			rows: [
				"...45...",
				"44455666",
				"44455677",
				"44455677",
				"44455677",
				"44455667",
				".444566.",
				".444566.",
				"..4456..",
				"...45...",
			],
		},
	],
};
