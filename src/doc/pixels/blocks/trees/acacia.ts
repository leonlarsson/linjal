import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ACACIA: IBlockRecipe = {
	id: "acacia",
	name: "Acacia",
	tags: "savanna africa umbrella flat",
	sways: 1,
	parts: [
		{ part: "crown", of: "leaf", shade: 2.6, at: [0, 27], size: [44, 8], leaf: 1 },
		{ part: "tube", of: "wood", shade: 3, size: [5, 14], top: 4, lean: -2 },
		{
			part: "bar",
			of: "wood",
			shade: 3,
			from: [-2, 12],
			to: [-15, 27],
			thick: 3,
			thin: 1,
			sag: 2,
		},
		{
			part: "bar",
			of: "wood",
			shade: 3.2,
			from: [-1, 13],
			to: [14, 27],
			thick: 3,
			thin: 1,
			sag: 2,
		},
		{ part: "bar", of: "wood", shade: 3.2, from: [-2, 14], to: [1, 27], thick: 2, thin: 1 },
		{ part: "crown", of: "leaf", shade: 4.6, at: [-11, 28], size: [[25, 29], 8], leaf: 1 },
		{ part: "crown", of: "leaf", shade: 4.8, at: [11, 30], size: [[26, 30], 9], leaf: 1 },
	],
};
