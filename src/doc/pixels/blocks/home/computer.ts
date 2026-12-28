import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COMPUTER: IBlockRecipe = {
	id: "computer",
	name: "Computer",
	tags: "desktop screen keyboard retro",
	outline: 0.9,
	lamp: { at: [0, 14], reach: 22 },
	parts: [
		{ part: "box", of: "sand", shade: 4.6, at: [0, 3], size: [24, 5], round: 1 },
		{ part: "pixels", at: [5, 5], of: "sand", rows: ["1111111..", ".........."] },
		{ part: "box", of: "sand", shade: 5.4, at: [0, 8], size: [21, 17], round: 2 },
		{ part: "box", of: "sand", shade: 3.4, at: [0, 11], size: [17, 12], round: 1 },
		{
			part: "box",
			of: "metal",
			shade: 0.6,
			at: [0, 12],
			size: [15, 10],
			round: 1,
			isFlat: true,
			glows: true,
		},
		{
			part: "pixels",
			at: [0, 13],
			of: "leaf",
			glows: true,
			rows: [
				"555.5555....",
				"............",
				"..5555.55...",
				"............",
				"..555.......",
				"............",
				"5.66........",
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 5,
			points: [
				[-11, 3],
				[11, 3],
				[14, 0],
				[-14, 0],
			],
		},
		{
			part: "pixels",
			at: [0, 1],
			of: "sand",
			rows: ["33.33.33.33.33.33.33", "33.3333333333333.33"],
		},
	],
};
