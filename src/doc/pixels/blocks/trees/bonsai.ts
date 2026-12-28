import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BONSAI: IBlockRecipe = {
	id: "bonsai",
	name: "Bonsai",
	tags: "japanese small pot tree",
	outline: 0.6,
	parts: [
		{ part: "crown", of: "pine", shade: 4, at: [-7, 13], size: [11, 6], leaf: 1 },
		{
			part: "bar",
			of: "wood",
			shade: 3.2,
			from: [-1, 4],
			to: [3, 10],
			thick: 4,
			thin: 3,
			sag: 1,
		},
		{
			part: "bar",
			of: "wood",
			shade: 3.4,
			from: [3, 9],
			to: [-1, 17],
			thick: 3,
			thin: 2,
			sag: -1,
		},
		{ part: "bar", of: "wood", shade: 3, from: [2, 9], to: [-6, 12], thick: 2 },
		{ part: "crown", of: "pine", shade: 5, at: [8, 14], size: [10, 6], leaf: 1 },
		{ part: "crown", of: "pine", shade: 5, at: [-1, 20], size: [15, 8], leaf: 1 },
		{ part: "box", of: "leaf", shade: 3, at: [0, 4], size: [12, 1] },
		{ part: "tube", of: "cloth", shade: 3, at: [0, 1], size: [12, 3], top: 15 },
		{ part: "box", of: "cloth", shade: 2, at: [-4, 0], size: [2, 1], isMirrored: true },
	],
};
