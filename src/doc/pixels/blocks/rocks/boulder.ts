import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BOULDER: IBlockRecipe = {
	id: "boulder",
	name: "Boulder",
	tags: "rock stone big gray",
	parts: [
		{
			part: "rock",
			size: [
				[20, 28],
				[14, 19],
			],
		},
		{
			part: "rock",
			shade: 3.6,
			at: [[-13, 13], 0],
			size: [
				[7, 10],
				[4, 6],
			],
		},
		{
			part: "fronds",
			of: "leaf",
			at: [[-10, 10], 0],
			count: 4,
			length: [3, 5],
			spread: 0.8,
			droop: 0.3,
		},
	],
};
