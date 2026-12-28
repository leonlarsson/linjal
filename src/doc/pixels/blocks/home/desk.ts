import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DESK: IBlockRecipe = {
	id: "desk",
	name: "Desk",
	tags: "study work writing drawers",
	outline: 0.9,
	parts: [
		{ part: "box", of: "wood", shade: 3.4, at: [-13, 0], size: [3, 11] },
		{ part: "box", of: "wood", shade: 2.2, at: [-4, 6], size: [16, 5] },
		{ part: "box", of: "wood", shade: 4, at: [9, 0], size: [12, 11] },
		{
			part: "box",
			of: "wood",
			shade: 4.8,
			at: [9, 1],
			size: [10, 4],
			repeat: { times: 2, by: [0, 5] },
		},
		{
			part: "box",
			of: "light",
			shade: 5,
			at: [9, 3],
			size: [2, 1],
			repeat: { times: 2, by: [0, 5] },
		},
		{ part: "box", of: "wood", shade: 5.4, at: [0, 11], size: [32, 3] },
		{ part: "block", block: "table-lamp", at: [-9, 14], scale: 0.8 },
		{
			part: "pixels",
			at: [7, 14],
			of: "stone",
			key: {
				b: ["brick", 4],
				c: ["brick", 3],
				g: ["leaf", 4],
				h: ["leaf", 3],
				w: ["wood", 4],
				k: ["cloth", 2],
			},
			rows: [
				"......w...",
				".....w....",
				"....kkk...",
				"gggggggh..",
				"g777777h..",
				"bbbbbbbbbc",
				"b77777777c",
			],
		},
	],
};
