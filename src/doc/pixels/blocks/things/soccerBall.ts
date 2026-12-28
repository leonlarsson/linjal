import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SOCCER_BALL: IBlockRecipe = {
	id: "soccer-ball",
	name: "Soccer ball",
	tags: "football sport play",
	outline: 1.4,
	parts: [
		{ part: "ball", of: "stone", shade: 6.2, at: [0, 7], size: [14, 14] },
		{
			part: "pixels",
			at: [0, 1],
			of: "metal",
			rows: [
				"...111....",
				"..........",
				"...........",
				".....2....1",
				"0...111...1",
				"0..11111..1",
				"....111....",
				"....1.1....",
				"..2.....2..",
				".11.....11.",
				"..1.....1..",
			],
		},
	],
};
