import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SMALL_CLOUD: IBlockRecipe = {
	id: "small-cloud",
	name: "Small cloud",
	tags: "sky white puff",
	floats: true,
	bobs: 1,
	parts: [
		{
			part: "puff",
			of: "sky",
			shade: 6.3,
			size: [
				[13, 18],
				[7, 9],
			],
		},
	],
};
