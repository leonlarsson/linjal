import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ANVIL: IBlockRecipe = {
	id: "anvil",
	name: "Anvil",
	tags: "smith forge iron",
	outline: 1,
	parts: [
		{
			part: "shape",
			of: "metal",
			shade: 2.4,
			points: [
				[-7, 0],
				[-7, 3],
				[-3, 5],
				[-3, 8],
				[4, 8],
				[4, 5],
				[8, 3],
				[8, 0],
			],
		},
		{
			part: "shape",
			of: "metal",
			shade: 3,
			points: [
				[-14, 12],
				[-10, 9],
				[-5, 7],
				[8, 7],
				[10, 9],
				[10, 12],
			],
		},
		{ part: "box", of: "metal", shade: 5, at: [1, 11], size: [18, 2], isFlat: true },
	],
};
