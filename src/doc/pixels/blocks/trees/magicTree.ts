import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MAGIC_TREE: IBlockRecipe = {
	id: "magic-tree",
	name: "Magic tree",
	tags: "glowing enchanted fantasy blue lights",
	sways: 1,
	lamp: { at: [0, 28], reach: 44 },
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 4.8,
			from: [2, 4],
			to: [9, 0],
			thick: 4,
			thin: 1,
			isMirrored: true,
		},
		{ part: "tube", of: "wood", shade: 5, size: [8, 20], top: 5, lean: [-3, 3] },
		{
			part: "pixels",
			at: [0, 5],
			rows: [".a.", "a.a", ".a.", ".a."],
			key: { a: ["sky", 6, true] },
		},
		{
			part: "crown",
			of: "cloth",
			shade: 3.4,
			at: [0, 29],
			size: [[34, 38], 25],
			fruit: { of: "bloom", count: 14, shade: 5 },
		},
		{
			part: "crown",
			of: "cloth",
			shade: 5,
			at: [[2, 5], 34],
			size: [23, 14],
			fruit: { of: "bloom", count: 6, shade: 5, size: 2 },
		},
		{
			part: "pixels",
			at: [
				[-15, 15],
				[20, 39],
			],
			rows: ["a"],
			key: { a: ["light", 7, true] },
			repeat: { times: 9, by: [0, 0] },
		},
		{
			part: "pixels",
			at: [
				[-12, 12],
				[22, 36],
			],
			rows: [".a.", "aba", ".a."],
			key: { a: ["sky", 6, true], b: ["sky", 7, true] },
			repeat: { times: 3, by: [0, 0] },
		},
		{
			part: "pixels",
			at: [
				[-19, 19],
				[4, 15],
			],
			rows: ["a"],
			key: { a: ["light", 7, true] },
			repeat: { times: 4, by: [0, 0] },
		},
	],
};
