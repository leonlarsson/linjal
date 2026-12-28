import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GOLD_RING: IBlockRecipe = {
	id: "gold-ring",
	name: "Ring",
	tags: "jewel gem wedding",
	outline: 1.2,
	picks: { gem: "bloom|leaf|sky|cloth" },
	parts: [
		{ part: "ring", of: "light", shade: 4.4, at: [0, 5.5], size: [12, 11], thick: 2 },
		{
			part: "pixels",
			at: [0, 9],
			of: "$gem",
			key: { g: ["light", 5] },
			rows: ["..4566..", ".456776.", "g345567g", "gg3456gg", ".gg34gg."],
		},
	],
};
