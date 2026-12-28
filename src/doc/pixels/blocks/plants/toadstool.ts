import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOADSTOOL: IBlockRecipe = {
	id: "toadstool",
	name: "Toadstool",
	tags: "mushroom red spots fairy amanita",
	outline: 0.6,
	parts: [
		{ part: "tube", of: "sand", shade: 5.4, size: [7, 9], top: 4 },
		{ part: "ball", of: "brick", shade: 2.9, at: [0.5, 8], size: [19, 18], keeps: "top" },
		{ part: "box", of: "sand", shade: 4, at: [0, 7], size: [15, 1] },
		{ part: "box", of: "sand", shade: 6, at: [0, 5], size: [7, 1] },
		{
			part: "pixels",
			of: "sky",
			at: [0, 9],
			rows: [
				"......77.....",
				".....7777....",
				"......77.....",
				"..77......77.",
				".7777.....777",
				".7777.77...7.",
				"..66..77.....",
			],
		},
	],
};
