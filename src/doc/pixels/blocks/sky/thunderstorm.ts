import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { RAIN } from "./skyParts";

export const THUNDERSTORM: IBlockRecipe = {
	id: "thunderstorm",
	name: "Thunderstorm",
	tags: "sky lightning storm cloud weather",
	floats: true,
	lamp: { at: [0, 12], reach: 40 },
	parts: [
		{ part: "pixels", of: "water", at: [-11, 6], rows: RAIN },
		{ part: "pixels", of: "water", at: [13, 4], rows: RAIN },
		{ part: "puff", of: "metal", shade: 3, at: [[-6, 6], 22], size: [30, 16] },
		{ part: "puff", of: "metal", shade: 2.2, at: [0, 17], size: [[44, 50], 13] },
		{
			part: "shape",
			of: "light",
			shade: 7,
			glows: true,
			points: [
				[0, 19],
				[6, 19],
				[3, 12],
				[7, 12],
				[-3, -1],
				[0, 8],
				[-4, 8],
			],
		},
	],
};
