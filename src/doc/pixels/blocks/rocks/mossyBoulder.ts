import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MOSSY_BOULDER: IBlockRecipe = {
	id: "mossy-boulder",
	name: "Mossy boulder",
	tags: "rock stone green forest",
	parts: [
		{
			part: "rock",
			size: [
				[22, 30],
				[15, 19],
			],
			moss: "leaf",
		},
		{
			part: "rock",
			at: [[10, 14], 0],
			size: [
				[9, 12],
				[6, 8],
			],
			moss: "leaf",
		},
	],
};
