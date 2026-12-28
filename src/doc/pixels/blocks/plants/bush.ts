import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BUSH: IBlockRecipe = {
	id: "bush",
	name: "Bush",
	tags: "shrub green round",
	sways: 1,
	parts: [
		{
			part: "crown",
			of: "leaf",
			at: [0, 8],
			size: [
				[20, 27],
				[15, 18],
			],
		},
	],
};
