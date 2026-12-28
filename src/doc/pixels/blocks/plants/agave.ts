import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const AGAVE: IBlockRecipe = {
	id: "agave",
	name: "Agave",
	tags: "succulent desert spiky tequila",
	parts: [
		{
			part: "fronds",
			of: "pine",
			shade: 3.6,
			count: 9,
			length: [11, 14],
			spread: 1.5,
			droop: 0,
			thick: 5,
		},
		{
			part: "fronds",
			of: "pine",
			shade: 5,
			count: 5,
			length: [9, 11],
			spread: 0.8,
			droop: 0,
			thick: 5,
		},
	],
};
