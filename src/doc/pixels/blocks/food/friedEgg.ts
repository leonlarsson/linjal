import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FRIED_EGG: IBlockRecipe = {
	id: "fried-egg",
	name: "Fried egg",
	tags: "breakfast sunny side up",
	outline: 1.6,
	parts: [
		{
			part: "pixels",
			of: "stone",
			rows: [
				"......777777....",
				"...7777777777...",
				".77777777777777.",
				"7777777777777777",
				"7777777777777777",
				".777777777777777",
				"..66777777777777",
				"...6667776666.7.",
				".....666.66.....",
			],
		},
		{ part: "ball", of: "light", shade: 4, at: [0, 5], size: [8, 6] },
		{ part: "pixels", at: [2, 6], of: "stone", rows: ["7"] },
	],
};
