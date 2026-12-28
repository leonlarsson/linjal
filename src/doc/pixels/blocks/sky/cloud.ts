import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CLOUD: IBlockRecipe = {
	id: "cloud",
	name: "Cloud",
	tags: "sky white fluffy cumulus",
	floats: true,
	bobs: 1,
	parts: [
		{
			part: "puff",
			of: "sky",
			shade: 6,
			size: [
				[30, 44],
				[13, 17],
			],
		},
	],
};
