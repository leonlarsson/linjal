import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOURGLASS: IBlockRecipe = {
	id: "hourglass",
	name: "Hourglass",
	tags: "time sand wait",
	outline: 1,
	parts: [
		{
			part: "shape",
			of: "sky",
			shade: 5.4,
			points: [
				[-5, 2],
				[-5, 5],
				[-1, 9],
				[-5, 13],
				[-5, 16],
				[5, 16],
				[5, 13],
				[1, 9],
				[5, 5],
				[5, 2],
			],
		},
		{
			part: "shape",
			of: "light",
			shade: 4.6,
			points: [
				[-3, 13],
				[3, 13],
				[1, 10],
				[-1, 10],
			],
		},
		{ part: "box", of: "light", shade: 5.4, at: [0, 5], size: [1, 6] },
		{
			part: "shape",
			of: "light",
			shade: 4.6,
			points: [
				[-4, 2],
				[0, 6],
				[4, 2],
			],
		},
		{ part: "box", of: "wood", shade: 4.2, size: [14, 3] },
		{ part: "box", of: "wood", shade: 4.6, at: [0, 15], size: [14, 3] },
		{ part: "box", of: "wood", shade: 3.4, at: [-6, 3], size: [1, 12] },
		{ part: "box", of: "wood", shade: 5, at: [6, 3], size: [1, 12] },
	],
};
