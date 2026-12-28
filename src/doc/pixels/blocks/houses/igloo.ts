import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const IGLOO: IBlockRecipe = {
	id: "igloo",
	name: "Igloo",
	tags: "snow ice arctic winter house",
	outline: 0.3,
	parts: [
		{
			part: "ball",
			of: "sky",
			shade: 5.4,
			texture: {
				layout: { kind: "rows", heights: [5], widths: [9, 8] },
				joint: 1.3,
				vary: 0.4,
			},
			at: [-3, 0],
			size: [40, 42],
			keeps: "top",
		},
		{
			part: "ball",
			of: "sky",
			shade: 5.4,
			texture: { layout: { kind: "rows", heights: [4], widths: [6] }, joint: 1.3 },
			at: [12, 1],
			size: [20, 24],
			keeps: "top",
		},
		{
			part: "ring",
			of: "sky",
			shade: 6,
			at: [13, 0],
			size: [18, 23],
			thick: 3,
			from: 0,
			to: 180,
		},
		{ part: "ball", of: "water", shade: 0.6, at: [13, 0], size: [12, 17], keeps: "top" },
		{ part: "puff", of: "sky", shade: 6, at: [-20, 0], size: [[9, 13], 4] },
		{ part: "puff", of: "sky", shade: 6, at: [25, 0], size: [[6, 9], 3] },
	],
};
