import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STREET_BIN: IBlockRecipe = {
	id: "street-bin",
	name: "Litter bin",
	tags: "trash garbage can rubbish",
	outline: 0.8,
	parts: [
		{
			part: "tube",
			of: "pine",
			shade: 4,
			size: [9, 12],
			top: 11,
			texture: {
				layout: { kind: "rows", heights: [2], widths: [99] },
				isTurned: true,
				joint: 1.4,
				gap: 1,
				vary: 0.2,
			},
		},
		{ part: "ball", of: "metal", shade: 1, at: [0, 12], size: [11, 3] },
		{ part: "tube", of: "metal", shade: 3, at: [-5, 12], size: [1, 3], isMirrored: true },
		{ part: "ball", of: "pine", shade: 4.6, at: [0, 15], size: [14, 7], keeps: "top" },
	],
};
