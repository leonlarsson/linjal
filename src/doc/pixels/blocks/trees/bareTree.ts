import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BARE_TREE: IBlockRecipe = {
	id: "bare-tree",
	name: "Bare tree",
	tags: "winter dead branches",
	parts: [
		{
			part: "twigs",
			of: "wood",
			shade: 3.4,
			height: [32, 40],
			thick: [4, 5],
			forks: 6,
			spread: 0.48,
		},
	],
};
