import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SAPLING: IBlockRecipe = {
	id: "sapling",
	name: "Sapling",
	tags: "young small tree planted stake",
	sways: 1,
	parts: [
		{ part: "bar", of: "wood", shade: 5, from: [-3, 0], to: [-3, 11], thick: 1.6 },
		{ part: "tube", of: "wood", shade: 3.2, size: [2, 12] },
		{ part: "bar", of: "cloth", shade: 4, from: [-3, 8], to: [1, 8], thick: 1 },
		{
			part: "crown",
			of: "leaf",
			shade: 4.8,
			at: [0, 17],
			size: [
				[11, 13],
				[11, 13],
			],
			leaf: 2,
		},
		{ part: "ball", of: "earth", shade: 3.6, at: [0, 0], size: [10, 5], keeps: "top" },
	],
};
