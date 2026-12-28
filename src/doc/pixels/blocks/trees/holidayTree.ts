import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOLIDAY_TREE: IBlockRecipe = {
	id: "holiday-tree",
	name: "Holiday tree",
	tags: "christmas xmas star lights winter",
	lamp: { at: [0, 40], reach: 26 },
	parts: [
		{ part: "tube", of: "brick", shade: 4, size: [8, 6], top: 10 },
		{ part: "fir", of: "pine", shade: 4.4, at: [0, 5], size: [24, 34], tiers: 4 },
		{
			part: "pixels",
			at: [
				[-8, 8],
				[9, 14],
			],
			rows: ["a"],
			key: { a: ["light", 6, true] },
			repeat: { times: 5, by: [0, 0] },
		},
		{
			part: "pixels",
			at: [
				[-6, 6],
				[17, 22],
			],
			rows: ["a"],
			key: { a: ["light", 6, true] },
			repeat: { times: 4, by: [0, 0] },
		},
		{
			part: "pixels",
			at: [
				[-7, 7],
				[10, 26],
			],
			of: "bloom",
			rows: ["46", "34"],
			repeat: { times: 5, by: [0, 0] },
		},
		{
			part: "pixels",
			at: [
				[-6, 6],
				[10, 26],
			],
			of: "cloth",
			rows: ["56", "45"],
			repeat: { times: 4, by: [0, 0] },
		},
		{
			part: "pixels",
			at: [0, 37],
			rows: ["..a..", "..a..", "aabaa", ".aba.", ".a.a."],
			key: { a: ["light", 5, true], b: ["light", 7, true] },
		},
	],
};
