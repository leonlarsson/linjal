import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FLOWER_VASE: IBlockRecipe = {
	id: "flower-vase",
	name: "Vase of flowers",
	tags: "bouquet tulips table",
	outline: 0.6,
	picks: { vase: "cloth|sky|brick", petal: "bloom|light|stone" },
	parts: [
		{
			part: "fronds",
			of: "leaf",
			at: [0, 10],
			count: 7,
			length: [7, 10],
			spread: 0.8,
			droop: 0.5,
			thick: 2,
		},
		{
			part: "pixels",
			at: [0, 14],
			of: "$petal",
			key: { c: ["light", 5], g: ["leaf", 3] },
			rows: [
				"......55......",
				".....5566.....",
				".....5cc6.....",
				".55...66...66.",
				"4555..g...5666",
				"4cc5..g...5cc6",
				".55...g....56.",
				"..g...g....g..",
				"..g...g...g...",
			],
		},
		{ part: "tube", of: "$vase", shade: 4, size: [6, 11], top: 5, bulge: 2.6 },
		{ part: "box", of: "$vase", shade: 5, at: [0, 11], size: [8, 2] },
		{ part: "pixels", at: [0, 5], of: "stone", rows: ["6.6.6.6.6", ".6.6.6.6."] },
	],
};
