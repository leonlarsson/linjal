import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PIG: IBlockRecipe = {
	id: "pig",
	name: "Pig",
	tags: "farm animal hog piglet",
	outline: 0.8,
	parts: [
		{ part: "box", of: "bloom", shade: 4, at: [-5, 0], size: [3, 5] },
		{ part: "box", of: "bloom", shade: 4, at: [6, 0], size: [3, 5] },
		{ part: "ring", of: "bloom", shade: 5, at: [-12, 10], size: [5, 5] },
		{ part: "ball", of: "bloom", shade: 5.6, at: [-1, 9], size: [23, 14] },
		{ part: "box", of: "bloom", shade: 5, at: [-8, 0], size: [3, 5] },
		{ part: "box", of: "bloom", shade: 5, at: [3, 0], size: [3, 5] },
		{
			part: "pixels",
			of: "bloom",
			shade: 5.8,
			at: [9, 5],
			rows: [
				"33......33",
				"333444433.",
				".34444443.",
				".44444444.",
				".4k4444k4.",
				".44333344.",
				".443n3n34.",
				".44333344.",
				"..444444..",
				"...3333...",
			],
			key: { k: ["metal", 0], n: ["bloom", 2] },
		},
	],
};
