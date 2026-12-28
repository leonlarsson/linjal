import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PINEAPPLE: IBlockRecipe = {
	id: "pineapple",
	name: "Pineapple",
	tags: "fruit tropical",
	outline: 1,
	parts: [
		{
			part: "fronds",
			of: "leaf",
			at: [0, 13],
			count: 7,
			length: [7, 9],
			spread: 0.9,
			droop: 0.8,
			thick: 2,
		},
		{
			part: "tube",
			of: "light",
			shade: 3,
			size: [9, 14],
			bulge: 1.2,
			texture: { layout: { kind: "rows", heights: [3], widths: [3] }, joint: 1.6, relief: 0.6 },
		},
	],
};
