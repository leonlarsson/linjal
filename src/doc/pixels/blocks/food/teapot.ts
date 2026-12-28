import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TEAPOT: IBlockRecipe = {
	id: "teapot",
	name: "Teapot",
	tags: "tea kettle hot",
	outline: 1,
	picks: { glaze: "cloth|bloom|leaf" },
	parts: [
		{ part: "ring", of: "$glaze", shade: 4, at: [8, 8], size: [9, 10], thick: 2 },
		{ part: "bar", of: "$glaze", shade: 4, from: [-5, 5], to: [-11, 12], thick: 5, thin: 3 },
		{ part: "ball", of: "$glaze", shade: 4.2, at: [0, 7], size: [18, 14] },
		{ part: "ball", of: "$glaze", shade: 5, at: [0, 13], size: [10, 5] },
		{ part: "ball", of: "light", shade: 4.6, at: [0, 16], size: [4, 4] },
		{
			part: "pixels",
			at: [0, 5],
			of: "sky",
			rows: ["..6..", ".6.6.", "6.y.6", ".6.6.", "..6.."],
			key: { y: ["light", 5] },
		},
	],
};
