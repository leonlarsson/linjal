import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TALL_GRASS: IBlockRecipe = {
	id: "tall-grass",
	name: "Tall grass",
	tags: "meadow savanna green",
	sways: 2,
	parts: [
		{
			part: "fronds",
			of: "leaf",
			shade: 2.8,
			at: [-8, 0],
			count: 6,
			length: [17, 23],
			spread: 0.35,
			droop: 0.3,
			thick: 2,
			repeat: { times: 3, by: [8, 0] },
		},
		{
			part: "fronds",
			of: "leaf",
			shade: 4.8,
			at: [-10, 0],
			count: 5,
			length: [10, 18],
			spread: 0.45,
			droop: 0.4,
			thick: 2,
			repeat: { times: 4, by: [6.6, 0] },
		},
	],
};
