import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { FLAKES } from "./skyParts";

export const SNOW_CLOUD: IBlockRecipe = {
	id: "snow-cloud",
	name: "Snow cloud",
	tags: "sky weather winter flakes",
	floats: true,
	parts: [
		{ part: "pixels", of: "sky", at: [-9, 1], rows: FLAKES },
		{ part: "pixels", of: "sky", at: [9, 0], rows: FLAKES, isFlipped: true },
		{
			part: "puff",
			of: "sky",
			shade: 5,
			at: [0, 12],
			size: [
				[34, 42],
				[14, 16],
			],
		},
	],
};
