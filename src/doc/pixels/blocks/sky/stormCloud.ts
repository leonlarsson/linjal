import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STORM_CLOUD: IBlockRecipe = {
	id: "storm-cloud",
	name: "Storm cloud",
	tags: "sky dark thunder weather",
	floats: true,
	parts: [
		{
			part: "puff",
			of: "metal",
			shade: 3,
			at: [[-6, 6], 6],
			size: [
				[26, 32],
				[15, 18],
			],
		},
		{
			part: "puff",
			of: "metal",
			shade: 2.2,
			size: [
				[42, 50],
				[13, 15],
			],
		},
	],
};
