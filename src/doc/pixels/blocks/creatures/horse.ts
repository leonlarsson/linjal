import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HORSE: IBlockRecipe = {
	id: "horse",
	name: "Horse",
	tags: "farm animal pony riding stallion",
	outline: 0.5,
	picks: { coat: "wood|brick|wood|sand|metal", mane: "metal|wood|metal" },
	parts: [
		{ part: "bar", of: "$coat", shade: 2.4, from: [-7, 13], to: [-6, 1], thick: 3, thin: 2 },
		{ part: "bar", of: "$coat", shade: 2.4, from: [8, 13], to: [10, 1], thick: 3, thin: 2 },
		{ part: "bar", of: "$mane", shade: 1.6, from: [-13, 18], to: [-17, 5], thick: 4, thin: 2 },
		{ part: "ball", of: "$coat", shade: 3.8, at: [-1, 16], size: [27, 12] },
		{
			part: "shape",
			of: "$coat",
			shade: 3.8,
			points: [
				[3, 16],
				[9, 30],
				[16, 29],
				[13, 13],
			],
		},
		{ part: "bar", of: "$coat", shade: 3.6, from: [-10, 15], to: [-11, 1], thick: 5, thin: 2 },
		{ part: "bar", of: "$coat", shade: 3.6, from: [6, 14], to: [6, 1], thick: 4, thin: 2 },
		{ part: "box", of: "metal", shade: 1, at: [-11, 0], size: [3, 2] },
		{ part: "box", of: "metal", shade: 1, at: [6, 0], size: [3, 2] },
		{
			part: "shape",
			of: "$coat",
			shade: 4.2,
			points: [
				[9, 30],
				[14, 32],
				[18, 29],
				[23, 23],
				[22, 20],
				[18, 20],
				[14, 24],
				[10, 25],
			],
		},
		{
			part: "shape",
			of: "$coat",
			shade: 3.4,
			points: [
				[10, 31],
				[11, 35],
				[14, 31],
			],
		},
		{ part: "bar", of: "$mane", shade: 1.6, from: [10, 31], to: [3, 20], thick: 4, thin: 3 },
		{ part: "box", of: "metal", shade: 0, at: [15.5, 27], size: [1, 2] },
		{ part: "box", of: "metal", shade: 1, at: [21.5, 22], size: [1, 1] },
	],
};
