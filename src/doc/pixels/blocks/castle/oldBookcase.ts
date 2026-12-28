import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const OLD_BOOKCASE: IBlockRecipe = {
	id: "old-bookcase",
	name: "Old bookcase",
	tags: "library shelf books wizard study skull potion",
	outline: 0.6,
	parts: [
		{ part: "box", of: "wood", shade: 2.6, size: [30, 44] },
		{ part: "box", of: "wood", shade: 0.6, at: [0, 3], size: [26, 37], isFlat: true },
		{ part: "block", block: "spellbook-row", at: [0, 4], repeat: { times: 4, by: [0, 9] } },
		{
			part: "box",
			of: "wood",
			shade: 4.4,
			at: [0, 3],
			size: [26, 1],
			isFlat: true,
			repeat: { times: 4, by: [0, 9] },
		},
		{ part: "box", of: "wood", shade: 4.6, at: [0, 41], size: [34, 3] },
		{ part: "box", of: "wood", shade: 4, at: [0, 0], size: [32, 3] },
		{
			part: "pixels",
			of: "sky",
			at: [9, 44],
			rows: ["f.", "y.", "6.", "66", "56"],
			key: { f: ["light", 4, true], y: ["light", 7, true] },
		},
	],
};
