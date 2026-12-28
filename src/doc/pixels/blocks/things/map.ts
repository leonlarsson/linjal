import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MAP: IBlockRecipe = {
	id: "map",
	name: "Treasure map",
	tags: "pirate paper route x",
	outline: 1.1,
	parts: [
		{
			part: "shape",
			of: "sand",
			shade: 5.4,
			points: [
				[-10, 2],
				[-10, 15],
				[-4, 13],
				[-4, 0],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 4.4,
			points: [
				[-4, 0],
				[-4, 13],
				[3, 15],
				[3, 2],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 5.8,
			points: [
				[3, 2],
				[3, 15],
				[10, 13],
				[10, 0],
			],
		},
		{
			part: "pixels",
			at: [0, 3],
			of: "brick",
			key: { g: ["leaf", 4], b: ["water", 4] },
			rows: [
				"..........3.3...",
				"gg.........3....",
				"ggg....2..3.3...",
				".g...2...2......",
				"....2...........",
				"..2..........bb.",
				".2..........bbb.",
			],
		},
	],
};
