import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel, windows } from "./vehicleParts";

export const BUS: IBlockRecipe = {
	id: "bus",
	name: "Bus",
	tags: "public transport coach city school",
	outline: 0.7,
	picks: { paint: "brick|light|leaf|cloth" },
	parts: [
		{ part: "box", of: "$paint", at: [0, 4], size: [66, 28], round: 3 },
		{ part: "box", of: "$paint", shade: 2.8, at: [0, 4], size: [66, 5], isFlat: true },
		{ part: "box", of: "stone", shade: 6.6, at: [0, 12], size: [66, 2], isFlat: true },
		{ part: "box", of: "$paint", shade: 5.4, at: [0, 30], size: [60, 1], isFlat: true },
		...windows(-27, 17, [8, 10], 5, 10),
		{ part: "box", of: "metal", shade: 1.4, at: [24, 5], size: [10, 22], isFlat: true },
		{
			part: "box",
			of: "sky",
			shade: 5,
			at: [21.5, 7],
			size: [4, 19],
			isFlat: true,
			repeat: { times: 2, by: [5, 0] },
		},
		{ part: "box", of: "sky", shade: 5, at: [32, 14], size: [2, 14], isFlat: true },
		{ part: "box", of: "metal", shade: 1, at: [0, 28], size: [16, 2], isFlat: true },
		{
			part: "box",
			of: "light",
			shade: 6,
			glows: true,
			at: [0, 28],
			size: [12, 1],
			isFlat: true,
		},
		{ part: "box", of: "light", shade: 7, glows: true, at: [32, 7], size: [2, 3] },
		{ part: "box", of: "metal", shade: 3, at: [0, 3], size: [67, 2] },
		...wheel(-20, 12),
		...wheel(12, 12),
	],
};
