import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LANTERN: IBlockRecipe = {
	id: "lantern",
	name: "Lantern",
	tags: "lamp light oil night",
	outline: 1,
	lamp: { at: [0, 7], reach: 42 },
	parts: [
		{
			part: "ring",
			of: "metal",
			shade: 3,
			at: [0, 15],
			size: [10, 10],
			thick: 1,
			from: 0,
			to: 180,
		},
		{ part: "tube", of: "metal", shade: 2.6, at: [0, 12], size: [10, 4], top: 4 },
		{ part: "tube", of: "light", shade: 5, at: [0, 3], size: [9, 9], bulge: 0.6, glows: true },
		{ part: "flame", at: [0, 3], size: [5, 6] },
		{ part: "box", of: "metal", shade: 2.6, at: [-5, 2], size: [1, 11] },
		{ part: "box", of: "metal", shade: 3.6, at: [4, 2], size: [1, 11] },
		{ part: "tube", of: "metal", shade: 2.8, size: [12, 3], top: 10 },
	],
};
