import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MIRROR: IBlockRecipe = {
	id: "mirror",
	name: "Mirror",
	tags: "looking glass wall",
	outline: 1,
	floats: true,
	parts: [
		{ part: "ball", of: "light", shade: 4, at: [0, 11], size: [18, 22] },
		{ part: "ball", of: "light", shade: 2.6, at: [0, 11], size: [14, 18] },
		{ part: "ball", of: "sky", shade: 4.6, at: [0, 11], size: [12, 16] },
		{
			part: "pixels",
			at: [0, 6],
			of: "sky",
			rows: [
				".....77..",
				"....77..6",
				"...77..6.",
				"..77..6..",
				".77..6...",
				"77..6....",
				"...6.....",
				"..6......",
			],
		},
		{
			part: "pixels",
			at: [0, 20],
			of: "light",
			rows: ["..66..", ".5665.", "445566", ".4455."],
		},
	],
};
