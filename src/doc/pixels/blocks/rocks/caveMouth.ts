import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAVE_MOUTH: IBlockRecipe = {
	id: "cave-mouth",
	name: "Cave mouth",
	tags: "entrance dungeon dark rock tunnel",
	parts: [
		{ part: "rock", shade: 3.6, at: [0, 0], size: [54, 38], moss: "leaf" },
		{ part: "rock", shade: 4, at: [-23, 0], size: [18, 17], moss: "leaf" },
		{ part: "rock", shade: 4.2, at: [23, 0], size: [18, 14], moss: "leaf" },
		{
			part: "shape",
			of: "stone",
			shade: 1.6,
			points: [
				[-14, 0],
				[-13, 14],
				[-7, 23],
				[1, 25],
				[9, 21],
				[13, 13],
				[14, 0],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: -0.5,
			points: [
				[-11, 0],
				[-10, 13],
				[-5, 20],
				[2, 22],
				[8, 18],
				[11, 11],
				[12, 0],
			],
		},
		{
			part: "tube",
			of: "stone",
			shade: 3,
			at: [-7, 14],
			size: [0, 7],
			top: 4,
			repeat: { times: 3, by: [6, 0.6] },
		},
		{ part: "pixels", at: [2, 7], rows: ["a..a"], key: { a: ["light", 5, true] } },
	],
};
