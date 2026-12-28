import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DICE: IBlockRecipe = {
	id: "dice",
	name: "Dice",
	tags: "game roll luck",
	outline: 1.1,
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 7,
			points: [
				[-8, 11],
				[0, 15],
				[8, 11],
				[0, 7],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 4.6,
			points: [
				[-8, 11],
				[0, 7],
				[0, -1],
				[-8, 3],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 5.8,
			points: [
				[8, 11],
				[0, 7],
				[0, -1],
				[8, 3],
			],
		},
		{ part: "pixels", at: [0, 10], of: "brick", rows: [".33.", "3333", ".33."] },
		{
			part: "pixels",
			at: [-4, 2],
			of: "metal",
			rows: ["1....", "1....", "....1", "....1", "....."],
		},
		{
			part: "pixels",
			at: [4, 2],
			of: "metal",
			rows: ["....1", "1...1", "1.1..", "..1.1", "1...1", "1...."],
		},
	],
};
