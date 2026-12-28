import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DORMER_WHITE: IBlockRecipe = {
	id: "dormer-white",
	name: "White dormer",
	tags: "roof window attic",
	floats: true,
	parts: [
		{ part: "box", of: "stone", shade: 5.6, size: [9, 8] },
		{
			part: "shape",
			of: "stone",
			shade: 5.6,
			points: [
				[-5, 8],
				[0, 12],
				[5, 8],
			],
		},
		{ part: "block", block: "window-small", at: [0, 1] },
		{
			part: "bar",
			of: "wood",
			shade: 2.6,
			from: [-6, 7],
			to: [0, 13],
			thick: 1.6,
			isMirrored: true,
		},
	],
};
