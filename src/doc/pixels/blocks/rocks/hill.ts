import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HILL: IBlockRecipe = {
	id: "hill",
	name: "Hill",
	tags: "green meadow grass land rolling",
	parts: [
		{ part: "block", block: "oak", at: [[8, 12], 17], scale: 0.6 },
		{
			part: "ball",
			of: "leaf",
			shade: 3.8,
			texture: "grass",
			at: [0, 0],
			size: [80, 40],
			keeps: "top",
		},
		{ part: "block", block: "bush", at: [-14, 15], scale: 0.35 },
		{
			part: "pixels",
			of: "sky",
			at: [
				[-24, 24],
				[3, 12],
			],
			rows: [".7.", "7l7", ".6."],
			key: { l: ["light", 4] },
			repeat: { times: 5, by: [0, 0] },
		},
		{
			part: "pixels",
			of: "bloom",
			at: [
				[-24, 24],
				[3, 12],
			],
			rows: [".5.", "5l5", ".4."],
			key: { l: ["light", 5] },
			repeat: { times: 4, by: [0, 0] },
		},
	],
};
