import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOUSEPLANT: IBlockRecipe = {
	id: "houseplant",
	name: "Potted plant",
	tags: "houseplant leaves green",
	outline: 0.5,
	sways: 1,
	picks: { pot: "brick|cloth|sand" },
	parts: [
		{
			part: "crown",
			of: "leaf",
			at: [0, 17],
			size: [
				[15, 19],
				[13, 16],
			],
			leaf: 3,
		},
		{ part: "tube", of: "$pot", shade: 4, size: [8, 8], top: 11 },
		{ part: "box", of: "$pot", shade: 4.8, at: [0, 7], size: [14, 3] },
	],
};
