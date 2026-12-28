import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { RAIN } from "./skyParts";

export const RAIN_CLOUD: IBlockRecipe = {
	id: "rain-cloud",
	name: "Rain cloud",
	tags: "sky weather shower wet",
	floats: true,
	parts: [
		{ part: "pixels", of: "water", at: [-9, 0], rows: RAIN },
		{ part: "pixels", of: "water", at: [9, 2], rows: RAIN },
		{
			part: "puff",
			of: "sky",
			shade: 4,
			at: [0, 13],
			size: [
				[34, 42],
				[14, 16],
			],
		},
	],
};
