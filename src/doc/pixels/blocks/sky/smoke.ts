import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SMOKE: IBlockRecipe = {
	id: "smoke",
	name: "Smoke",
	tags: "steam plume chimney fire",
	floats: true,
	sways: 2,
	parts: [
		{
			part: "ball",
			of: "stone",
			shade: 5.2,
			at: [[8, 13], 38],
			size: [
				[12, 16],
				[9, 12],
			],
		},
		{ part: "ball", of: "stone", shade: 5, at: [[3, 6], 34], size: [[14, 17], 13] },
		{ part: "ball", of: "stone", shade: 4.8, at: [[5, 9], 26], size: [[12, 14], 12] },
		{ part: "ball", of: "stone", shade: 4.6, at: [[0, 3], 20], size: [[10, 12], 11] },
		{ part: "ball", of: "stone", shade: 4.2, at: [[2, 4], 13], size: [9, 9] },
		{ part: "ball", of: "stone", shade: 3.8, at: [[-1, 1], 7], size: [7, 8] },
		{ part: "ball", of: "stone", shade: 3.2, at: [0, 2], size: [4, 5] },
	],
};
