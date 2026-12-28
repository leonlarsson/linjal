import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SEWING_MACHINE: IBlockRecipe = {
	id: "sewing-machine",
	name: "Sewing machine",
	tags: "craft thread needle",
	outline: 0.9,
	parts: [
		{ part: "box", of: "wood", shade: 4.6, size: [30, 4], round: 1 },
		{ part: "box", of: "metal", shade: 1.8, at: [8, 4], size: [7, 13] },
		{ part: "box", of: "metal", shade: 2, at: [-1, 13], size: [25, 6], round: 2 },
		{ part: "box", of: "metal", shade: 2.2, at: [-11, 9], size: [5, 9], round: 1 },
		{ part: "box", of: "metal", shade: 5.6, at: [-11, 4], size: [1, 6] },
		{ part: "box", of: "metal", shade: 5, at: [-10, 4], size: [7, 1] },
		{ part: "ring", of: "metal", shade: 3.6, at: [13.5, 15], size: [7, 9], thick: 2 },
		{ part: "box", of: "brick", shade: 4.4, at: [2, 19], size: [4, 4] },
		{ part: "pixels", at: [-1, 14], of: "light", rows: ["5.555.555.5", ".5.5.5.5.5."] },
		{
			part: "shape",
			of: "bloom",
			shade: 4.8,
			points: [
				[-15, 1],
				[-15, 5],
				[-5, 5],
				[-7, 1],
			],
		},
	],
};
