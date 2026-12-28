import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const AMBULANCE: IBlockRecipe = {
	id: "ambulance",
	name: "Ambulance",
	tags: "hospital emergency rescue doctor siren",
	outline: 0.7,
	lamp: { at: [6, 28], reach: 18 },
	parts: [
		{ part: "box", of: "cloth", shade: 5, glows: true, at: [6, 25], size: [5, 3] },
		{
			part: "shape",
			of: "stone",
			shade: 6.4,
			points: [
				[-24, 3],
				[-24, 25],
				[11, 25],
				[18, 14],
				[24, 12],
				[25, 9],
				[25, 3],
			],
		},
		{ part: "box", of: "stone", shade: 4.6, at: [0, 3], size: [48, 3], isFlat: true },
		{ part: "box", of: "brick", shade: 3.6, at: [0, 8], size: [48, 3], isFlat: true },
		{ part: "bar", of: "stone", shade: 4.6, from: [5, 6], to: [5, 24] },
		{
			part: "shape",
			of: "sky",
			shade: 5,
			points: [
				[7, 14],
				[7, 22],
				[11, 22],
				[16, 14],
			],
		},
		{ part: "box", of: "brick", shade: 3.6, at: [-10, 13], size: [3, 9], isFlat: true },
		{ part: "box", of: "brick", shade: 3.6, at: [-10, 16], size: [9, 3], isFlat: true },
		{ part: "box", of: "light", shade: 7, glows: true, at: [23.5, 8], size: [3, 3] },
		{ part: "box", of: "metal", shade: 3, at: [0, 2], size: [51, 2] },
		...wheel(-14, 10),
		...wheel(15, 10),
	],
};
