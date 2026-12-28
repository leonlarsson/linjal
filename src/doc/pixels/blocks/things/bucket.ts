import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BUCKET: IBlockRecipe = {
	id: "bucket",
	name: "Bucket",
	tags: "pail water carry",
	outline: 0.9,
	parts: [
		{
			part: "ring",
			of: "metal",
			shade: 4,
			at: [0, 11],
			size: [14, 14],
			thick: 1,
			from: 0,
			to: 180,
		},
		{
			part: "tube",
			of: "wood",
			shade: 4.2,
			size: [11, 12],
			top: 15,
			texture: {
				layout: { kind: "rows", heights: [3], widths: [99] },
				isTurned: true,
				joint: 1.2,
				relief: 0.2,
				vary: 0.5,
			},
		},
		{ part: "tube", of: "metal", shade: 3.8, at: [0, 2], size: [12, 2] },
		{ part: "tube", of: "metal", shade: 3.8, at: [0, 8], size: [15, 2] },
		{ part: "ball", of: "wood", shade: 3, at: [0, 12], size: [15, 4] },
		{ part: "ball", of: "water", shade: 5, at: [0, 12], size: [12, 2] },
	],
};
