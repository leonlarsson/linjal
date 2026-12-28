import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const REEDS: IBlockRecipe = {
	id: "reeds",
	name: "Reeds",
	tags: "marsh river water grass",
	sways: 2,
	parts: [
		{
			part: "fronds",
			of: "leaf",
			shade: 2.8,
			at: [-3, 0],
			count: 7,
			length: [20, 30],
			spread: 0.3,
			droop: 0.1,
			thick: 2,
			repeat: { times: 2, by: [7, 0] },
		},
		{
			part: "fronds",
			of: "leaf",
			shade: 4.6,
			at: [-5, 0],
			count: 5,
			length: [12, 22],
			spread: 0.4,
			droop: 0.3,
			thick: 2,
			repeat: { times: 3, by: [5, 0] },
		},
	],
};
