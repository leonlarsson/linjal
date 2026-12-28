import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PALM_IN_POT: IBlockRecipe = {
	id: "palm-in-pot",
	name: "Palm in a pot",
	tags: "houseplant fronds green tall",
	outline: 0.3,
	sways: 1,
	parts: [
		{
			part: "fronds",
			of: "leaf",
			at: [0, 9],
			count: 7,
			length: [15, 19],
			spread: 1.1,
			droop: 1,
			isFeathered: true,
		},
		{ part: "tube", texture: "wicker", of: "wood", size: [10, 9], top: 13 },
		{ part: "box", of: "wood", shade: 5, at: [0, 8], size: [14, 2] },
	],
};
