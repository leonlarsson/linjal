import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BLUEBERRY_BUSH: IBlockRecipe = {
	id: "blueberry-bush",
	name: "Blueberry bush",
	tags: "fruit shrub forage",
	sways: 1,
	parts: [
		{
			part: "crown",
			of: "leaf",
			shade: 4.4,
			at: [0, 7],
			size: [[21, 25], 14],
			leaf: 1,
			fruit: { of: "cloth", count: [10, 13], shade: 3, size: 2 },
		},
	],
};
