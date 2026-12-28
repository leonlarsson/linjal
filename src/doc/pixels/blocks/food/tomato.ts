import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOMATO: IBlockRecipe = {
	id: "tomato",
	name: "Tomato",
	tags: "vegetable red",
	outline: 1.3,
	parts: [
		{ part: "ball", of: "brick", shade: 3.8, at: [0, 5.5], size: [14, 11] },
		{
			part: "pixels",
			at: [0, 8],
			of: "leaf",
			rows: ["...5...", "...5...", "4455566", ".4.4.5.", "4..4..5"],
		},
		{ part: "pixels", at: [5, 6], of: "sky", rows: ["6"] },
	],
};
