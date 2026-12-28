import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LAVENDER: IBlockRecipe = {
	id: "lavender",
	name: "Lavender",
	tags: "purple flower herb provence",
	sways: 1,
	parts: [
		{
			part: "fronds",
			of: "pine",
			shade: 4.4,
			count: 11,
			length: [6, 9],
			spread: 0.8,
			droop: 0.2,
		},
		{
			part: "pixels",
			of: "cloth",
			at: [-8, [5, 7]],
			rows: [".5.", ".45", "34.", ".45", "34.", ".3.", ".g.", ".g.", ".g."],
			key: { g: ["pine", 4] },
			repeat: { times: 5, by: [4, 0] },
		},
		{
			part: "pixels",
			of: "cloth",
			at: [-6, [7, 11]],
			rows: [".6.", ".56", "45.", ".56", "45.", ".45", ".4.", ".g.", ".g.", ".g.", ".g."],
			key: { g: ["pine", 5] },
			repeat: { times: 4, by: [4, 0] },
		},
	],
};
