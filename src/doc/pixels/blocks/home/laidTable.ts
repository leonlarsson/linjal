import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LAID_TABLE: IBlockRecipe = {
	id: "laid-table",
	name: "Laid table",
	tags: "dinner feast cloth bread",
	outline: 0.6,
	parts: [
		{ part: "block", block: "table" },
		{ part: "box", of: "stone", shade: 6.4, at: [0, 9], size: [26, 4], isFlat: true },
		{
			part: "pixels",
			at: [0, 5],
			of: "stone",
			rows: [
				"55565556555655565556555655",
				"6.666.666.666.666.666.666.",
				"..5...5...5...5...5...5...",
			],
		},
		{ part: "block", block: "wine-bottle", at: [9, 12], scale: 0.7 },
		{ part: "block", block: "bread", at: [-6, 12], scale: 0.7 },
		{ part: "block", block: "candle", at: [3, 12], scale: 0.9 },
	],
};
