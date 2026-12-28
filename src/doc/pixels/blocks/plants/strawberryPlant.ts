import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STRAWBERRY_PLANT: IBlockRecipe = {
	id: "strawberry-plant",
	name: "Strawberries",
	tags: "farm fruit crop garden berry",
	sways: 1,
	outline: 0.3,
	parts: [
		{ part: "crown", of: "leaf", shade: 3.8, at: [0, 9], size: [24, 12], leaf: 3 },
		{
			part: "pixels",
			of: "bloom",
			at: [-8, 1],
			rows: [".ggg.", "3g3g4", "33l45", "2l33.", ".23.."],
			key: { g: ["leaf", 6], l: ["light", 6] },
		},
		{
			part: "pixels",
			of: "bloom",
			at: [0, 0],
			rows: ["..g..", ".ggg.", "3g4g5", "33l45", "2344l", ".l34.", "..3.."],
			key: { g: ["leaf", 6], l: ["light", 6] },
		},
		{
			part: "pixels",
			of: "bloom",
			at: [8, 2],
			rows: [".ggg.", "3g4g5", "3l445", "234l.", "..3.."],
			key: { g: ["leaf", 6], l: ["light", 6] },
		},
		{
			part: "pixels",
			of: "sky",
			at: [-4, 11],
			rows: [".7.7.", "77l77", ".7l7.", ".6.6."],
			key: { l: ["light", 4] },
		},
	],
};
