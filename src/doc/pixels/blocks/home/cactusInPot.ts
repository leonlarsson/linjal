import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CACTUS_IN_POT: IBlockRecipe = {
	id: "cactus-in-pot",
	name: "Cactus in a pot",
	tags: "houseplant prickly flower",
	outline: 0.8,
	parts: [
		{
			part: "tube",
			of: "leaf",
			shade: 3.8,
			at: [0, 7],
			size: [8, 9],
			bulge: 0.6,
			texture: { layout: { kind: "rows", heights: [99], widths: [2] }, joint: 1.2 },
		},
		{ part: "ball", of: "leaf", shade: 4, at: [0, 16], size: [8, 7], keeps: "top" },
		{
			part: "pixels",
			at: [0, 8],
			of: "sand",
			rows: [".6....", "....6.", ".6....", "....6.", ".6...."],
		},
		{ part: "pixels", at: [2, 18], of: "bloom", rows: [".55.", "5665", ".55."] },
		{ part: "tube", of: "brick", shade: 4, size: [8, 6], top: 10 },
		{ part: "box", of: "brick", shade: 4.8, at: [0, 6], size: [13, 3] },
	],
};
