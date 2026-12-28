import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CUPCAKE: IBlockRecipe = {
	id: "cupcake",
	name: "Cupcake",
	tags: "muffin dessert cherry",
	outline: 1,
	parts: [
		{
			part: "tube",
			of: "cloth",
			shade: 4.6,
			size: [9, 7],
			top: 13,
			texture: { layout: { kind: "rows", heights: [99], widths: [2] }, joint: 1.6 },
		},
		{ part: "ball", of: "bloom", shade: 5.4, at: [0, 8], size: [15, 7] },
		{ part: "ball", of: "bloom", shade: 5.6, at: [0, 11], size: [11, 6] },
		{ part: "ball", of: "bloom", shade: 5.8, at: [0, 14], size: [6, 5] },
		{ part: "ball", of: "brick", shade: 3.4, at: [0.5, 17], size: [5, 5] },
		{ part: "pixels", at: [1, 18], of: "sky", rows: ["6"] },
	],
};
