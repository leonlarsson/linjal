import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOMATO_PLANT: IBlockRecipe = {
	id: "tomato-plant",
	name: "Tomato plant",
	tags: "farm crop vegetable stake garden",
	sways: 1,
	parts: [
		{ part: "bar", of: "wood", shade: 5, from: [0, 0], to: [0, 29], thick: 1.6 },
		{ part: "crown", of: "leaf", shade: 3.4, at: [0, 15], size: [19, 23], leaf: 2 },
		{
			part: "pixels",
			of: "brick",
			at: [-5, 9],
			rows: [".gkg.", "34k55", "34456", "33445", ".333."],
			key: { g: ["leaf", 6], k: ["leaf", 3] },
			shade: 3.6,
		},
		{
			part: "pixels",
			of: "brick",
			at: [5, 15],
			rows: [".gkg.", "34k55", "34456", "33445", ".333."],
			key: { g: ["leaf", 6], k: ["leaf", 3] },
			shade: 3.6,
		},
		{
			part: "pixels",
			of: "brick",
			at: [3, 5],
			rows: [".gkg.", "34k55", "34456", "33445", ".333."],
			key: { g: ["leaf", 6], k: ["leaf", 3] },
			shade: 3.6,
		},
		{
			part: "pixels",
			of: "light",
			at: [-4, 19],
			rows: [".g.", "345", "334"],
			key: { g: ["leaf", 5] },
		},
	],
};
