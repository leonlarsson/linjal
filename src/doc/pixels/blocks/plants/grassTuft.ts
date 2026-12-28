import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GRASS_TUFT: IBlockRecipe = {
	id: "grass-tuft",
	name: "Grass tuft",
	tags: "small green ground",
	sways: 1,
	parts: [
		{
			part: "fronds",
			of: "leaf",
			shade: 4.2,
			count: [7, 9],
			length: [5, 9],
			spread: 0.9,
			droop: 0.4,
			thick: 1.6,
		},
	],
};
