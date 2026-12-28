import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BARREL: IBlockRecipe = {
	id: "barrel",
	name: "Barrel",
	tags: "keg cask wine",
	outline: 0.9,
	parts: [
		{
			part: "tube",
			of: "wood",
			shade: 4.2,
			size: [11, 16],
			bulge: 1.7,
			texture: {
				layout: { kind: "rows", heights: [3], widths: [99] },
				isTurned: true,
				joint: 1.2,
				relief: 0.2,
				vary: 0.6,
			},
		},
		{
			part: "tube",
			of: "metal",
			shade: 3.4,
			at: [0, 3],
			size: [14, 2],
			repeat: { times: 2, by: [0, 8] },
		},
		{ part: "ball", of: "wood", shade: 5, at: [0, 16], size: [11, 4] },
		{ part: "ball", of: "wood", shade: 3, at: [0, 16], size: [8, 2] },
	],
};
