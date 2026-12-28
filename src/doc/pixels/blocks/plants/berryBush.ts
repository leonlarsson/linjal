import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BERRY_BUSH: IBlockRecipe = {
	id: "berry-bush",
	name: "Berry bush",
	tags: "fruit shrub red forage",
	sways: 1,
	parts: [
		{
			part: "crown",
			of: "leaf",
			shade: 3.6,
			at: [0, 8],
			size: [[21, 25], 17],
			fruit: { of: "bloom", count: [9, 13], shade: 3.6, size: 2 },
		},
	],
};
