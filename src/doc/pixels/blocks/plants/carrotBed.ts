import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CARROT_BED: IBlockRecipe = {
	id: "carrot-bed",
	name: "Carrots",
	tags: "farm crop vegetable garden ground row",
	sways: 1,
	parts: [
		{ part: "tube", of: "earth", shade: 3.4, texture: "dirt", size: [32, 5], top: 27 },
		{
			part: "pixels",
			of: "brick",
			at: [-10, 4],
			rows: ["5665", "4555", "3444"],
			repeat: { times: 3, by: [10, 0] },
		},
		{
			part: "fronds",
			of: "leaf",
			shade: 4.6,
			at: [-10, 7],
			count: 6,
			length: [6, 9],
			spread: 0.7,
			droop: 0.4,
			isFeathered: true,
			repeat: { times: 3, by: [10, 0] },
		},
	],
};
