import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const EGGPLANT: IBlockRecipe = {
	id: "eggplant",
	name: "Eggplant",
	tags: "vegetable aubergine purple",
	outline: 0.8,
	parts: [
		{ part: "bar", of: "cloth", shade: 1, from: [-2, 5], to: [4, 11], thick: 10, thin: 6 },
		{ part: "ball", of: "cloth", shade: 1, at: [-2, 5], size: [12, 10] },
		{ part: "pixels", at: [1, 5], of: "cloth", rows: ["...7", "..6.", ".6..", "5..."] },
		{
			part: "pixels",
			at: [5, 9],
			of: "leaf",
			rows: [".....55", "....55.", ".4555..", "445555.", ".4.455.", "...4.5."],
		},
	],
};
