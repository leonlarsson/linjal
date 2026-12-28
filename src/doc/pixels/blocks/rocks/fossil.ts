import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FOSSIL: IBlockRecipe = {
	id: "fossil",
	name: "Fossil",
	tags: "ammonite shell stone ancient spiral",
	outline: 0.8,
	parts: [
		{ part: "rock", of: "stone", shade: 3.4, size: [27, 23] },
		{ part: "ball", of: "earth", shade: 1.4, at: [0.5, 10.5], size: [18, 16] },
		{ part: "ring", of: "sand", shade: 5, at: [0.5, 10.5], size: [17, 15], thick: 3 },
		{ part: "ring", of: "sand", shade: 5.4, at: [0.5, 10.5], size: [8, 7], thick: 1.6 },
		{ part: "bar", of: "sand", shade: 5, from: [4, 10], to: [6, 8], thick: 2 },
		{
			part: "pixels",
			of: "earth",
			at: [0, 3],
			rows: [
				"......3...3.....",
				"...3............",
				"................",
				"..3...........3.",
				"................",
				"3...............",
				"...............3",
				"................",
				"3..............",
				"...............3",
				".3..............",
				".............3..",
				"...3............",
				"......3...3.....",
			],
		},
	],
};
