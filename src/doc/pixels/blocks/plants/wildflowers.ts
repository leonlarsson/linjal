import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WILDFLOWERS: IBlockRecipe = {
	id: "wildflowers",
	name: "Wildflowers",
	tags: "meadow flower patch mixed grass",
	sways: 1,
	parts: [
		{
			part: "fronds",
			of: "leaf",
			shade: 3.4,
			at: [-10, 0],
			count: 7,
			length: [5, 9],
			spread: 0.8,
			droop: 0.3,
			repeat: { times: 4, by: [7, 0] },
		},
		{
			part: "pixels",
			of: "bloom",
			at: [-12, [5, 9]],
			rows: [".5.", "5l5", ".4.", ".g.", ".g.", ".g."],
			key: { l: ["light", 5], g: ["leaf", 4] },
			repeat: { times: 3, by: [[9, 11], 0] },
		},
		{
			part: "pixels",
			of: "cloth",
			at: [-8, [5, 9]],
			rows: [".6.", "6l5", ".5.", ".g.", ".g.", ".g."],
			key: { l: ["light", 5], g: ["leaf", 4] },
			repeat: { times: 3, by: [[9, 11], 0] },
		},
		{
			part: "pixels",
			of: "sky",
			at: [-4, [6, 10]],
			rows: [".7.", "7l7", ".6.", ".g.", ".g.", ".g."],
			key: { l: ["light", 4], g: ["leaf", 4] },
			repeat: { times: 2, by: [[10, 12], 0] },
		},
	],
};
