import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STRUCK_TREE: IBlockRecipe = {
	id: "struck-tree",
	name: "Struck tree",
	tags: "lightning burnt split broken dead",
	parts: [
		{ part: "tube", of: "wood", shade: 2.4, texture: "bark", size: [9, 14], top: 7 },
		{
			part: "shape",
			of: "wood",
			shade: 2,
			points: [
				[-4, 13],
				[-9, 30],
				[-5, 25],
				[-3, 28],
				[0, 13],
			],
			faces: [-0.4, 0],
		},
		{
			part: "shape",
			of: "wood",
			shade: 2.6,
			points: [
				[0, 12],
				[5, 24],
				[6, 21],
				[10, 27],
				[4, 12],
			],
			faces: [0.4, 0],
		},
		{
			part: "shape",
			of: "light",
			shade: 2.4,
			points: [
				[-3, 24],
				[-1, 13],
				[0, 6],
				[1, 13],
				[4, 20],
				[0, 14],
			],
		},
		{ part: "bar", of: "wood", shade: 2.4, from: [-6, 20], to: [-14, 25], thick: 2, thin: 1 },
		{
			part: "bar",
			of: "wood",
			shade: 2.4,
			from: [3, 3],
			to: [9, 0],
			thick: 3,
			thin: 1,
			isMirrored: true,
		},
		{ part: "flame", at: [7, 24], size: [4, 6] },
	],
};
