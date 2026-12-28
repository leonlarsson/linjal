import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAMPFIRE: IBlockRecipe = {
	id: "campfire",
	name: "Campfire",
	tags: "fire camp logs warm night",
	lamp: { at: [0, 6], reach: 34 },
	parts: [
		{ part: "rock", at: [-4, 2], size: [5, 3], isMirrored: true },
		{
			part: "bar",
			of: "wood",
			shade: 2.4,
			from: [-7, 1],
			to: [5, 5],
			thick: 3,
			isMirrored: true,
		},
		{ part: "flame", at: [0, 3], size: [11, 16] },
		{ part: "ball", of: "sand", shade: 5, at: [-7, 2], size: [3, 3] },
		{ part: "ball", of: "sand", shade: 5, at: [7, 2], size: [3, 3] },
		{ part: "rock", at: [-9, 0], size: [5, 4], isMirrored: true },
		{ part: "rock", at: [-4, -1], size: [6, 3], isMirrored: true },
	],
};
