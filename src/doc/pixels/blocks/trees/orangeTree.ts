import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ORANGE_TREE: IBlockRecipe = {
	id: "orange-tree",
	name: "Orange tree",
	tags: "fruit citrus orchard",
	sways: 1,
	parts: [
		{ part: "tube", of: "wood", shade: 3.2, size: [4, 11], top: 3 },
		{
			part: "crown",
			of: "leaf",
			shade: 3.4,
			at: [0, 20],
			size: [
				[22, 24],
				[20, 22],
			],
			fruit: { of: "light", count: [8, 11], shade: 2, size: 2 },
		},
	],
};
