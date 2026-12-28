import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { RAIN } from "./skyParts";

export const RAIN_BLOCK: IBlockRecipe = {
	id: "rain",
	name: "Rain",
	tags: "sky weather drops shower falling",
	floats: true,
	parts: [
		{
			part: "pixels",
			of: "water",
			at: [-10, 0],
			rows: RAIN,
			repeat: { times: 2, by: [20, 5] },
		},
		{
			part: "pixels",
			of: "water",
			at: [-6, 18],
			rows: RAIN,
			repeat: { times: 2, by: [20, 5] },
		},
	],
};
