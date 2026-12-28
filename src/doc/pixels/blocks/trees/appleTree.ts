import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const APPLE_TREE: IBlockRecipe = {
	id: "apple-tree",
	name: "Apple tree",
	tags: "fruit orchard red",
	sways: 1,
	parts: [
		{ part: "tube", of: "wood", shade: 3.4, size: [5, [10, 13]], top: 3, lean: [-2, 2] },
		{
			part: "crown",
			of: "leaf",
			at: [0, [19, 21]],
			size: [
				[24, 28],
				[18, 21],
			],
			fruit: { of: "bloom", count: [6, 9], shade: 3.4, size: 2 },
		},
	],
};
