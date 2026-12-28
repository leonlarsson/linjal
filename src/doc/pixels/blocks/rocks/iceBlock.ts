import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ICE_BLOCK: IBlockRecipe = {
	id: "ice-block",
	name: "Ice block",
	tags: "frozen cube winter cold",
	outline: 0.7,
	parts: [
		{ part: "box", of: "sky", shade: 4.4, size: [18, 14], isFlat: true },
		{
			part: "shape",
			of: "sky",
			shade: 6.4,
			points: [
				[-9, 14],
				[-5, 18],
				[13, 18],
				[9, 14],
			],
		},
		{
			part: "shape",
			of: "sky",
			shade: 3.2,
			points: [
				[9, 0],
				[9, 14],
				[13, 18],
				[13, 4],
			],
		},
		{
			part: "pixels",
			of: "sky",
			at: [0, 1],
			rows: [
				"777777777777777777",
				"7......6..........",
				"7..77...6.........",
				"7.77.....6....33..",
				"7.7.......6..3....",
				"7..........63.....",
				"7..........36.....",
				"7.........3..6....",
				"7.....33..........",
				"7....3............",
				"7.................",
			],
		},
	],
};
