import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FISH: IBlockRecipe = {
	id: "fish",
	name: "Fish",
	tags: "sea animal tropical swim aquarium",
	outline: 0.6,
	floats: true,
	bobs: 1,
	picks: { body: "brick|light|cloth|bloom|water", marks: "stone|light|metal" },
	parts: [
		{
			part: "shape",
			of: "$body",
			shade: 3.4,
			points: [
				[-7, 7],
				[-15, 13],
				[-13, 7],
				[-15, 0],
				[-7, 6],
			],
		},
		{
			part: "shape",
			of: "$body",
			shade: 3.4,
			points: [
				[-5, 10],
				[-3, 16],
				[5, 15],
				[6, 11],
			],
		},
		{
			part: "shape",
			of: "$body",
			shade: 3,
			points: [
				[-2, 3],
				[-5, -1],
				[2, 2],
			],
		},
		{ part: "ball", of: "$body", shade: 4.4, at: [1, 7], size: [21, 13] },
		{ part: "bar", of: "$marks", shade: 6, from: [3, 2], to: [3, 13], thick: 2 },
		{ part: "bar", of: "$marks", shade: 6, from: [-4, 4], to: [-4, 11], thick: 2 },
		{ part: "ball", of: "stone", shade: 7, at: [7.5, 8.5], size: [4, 4] },
		{ part: "box", of: "metal", shade: 0, at: [8, 8], size: [2, 2] },
		{ part: "bar", of: "$body", shade: 2, from: [9, 4], to: [11, 5] },
	],
};
