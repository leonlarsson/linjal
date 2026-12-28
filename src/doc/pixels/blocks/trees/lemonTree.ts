import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LEMON_TREE: IBlockRecipe = {
	id: "lemon-tree",
	name: "Lemon tree",
	tags: "fruit citrus yellow pot terrace",
	sways: 1,
	outline: 0.4,
	parts: [
		{ part: "tube", of: "wood", shade: 3.4, at: [0, 7], size: [2, 11] },
		{ part: "tube", of: "brick", shade: 4, size: [8, 8], top: 12 },
		{ part: "box", of: "brick", shade: 4.8, at: [0, 7], size: [14, 2] },
		{
			part: "crown",
			of: "leaf",
			shade: 4.2,
			at: [0, 24],
			size: [19, 17],
			fruit: { of: "light", count: [6, 9], shade: 5, size: 2 },
		},
	],
};
