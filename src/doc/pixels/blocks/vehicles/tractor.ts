import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const TRACTOR: IBlockRecipe = {
	id: "tractor",
	name: "Tractor",
	tags: "farm field plow",
	outline: 0.6,
	picks: { paint: "leaf|brick|cloth|light" },
	parts: [
		{ part: "tube", of: "metal", shade: 2, at: [13, 17], size: [2, 11] },
		{ part: "box", of: "$paint", shade: 3, at: [-7, 28], size: [20, 2] },
		{ part: "box", of: "metal", shade: 2, at: [0, 14], size: [2, 15] },
		{ part: "box", of: "metal", shade: 2, at: [-14, 14], size: [2, 15] },
		{ part: "box", of: "sky", shade: 5, at: [-7, 17], size: [12, 11], isFlat: true },
		{ part: "bar", of: "sky", shade: 7, from: [-10, 19], to: [-4, 26], thick: 2 },
		{ part: "box", of: "$paint", at: [10, 8], size: [20, 10], round: 1 },
		{ part: "box", of: "metal", shade: 1.6, at: [18, 8], size: [4, 9] },
		{
			part: "bar",
			of: "$paint",
			shade: 2.6,
			from: [5, 10],
			to: [14, 10],
			repeat: { times: 3, by: [0, 2] },
		},
		{ part: "box", of: "$paint", shade: 3, at: [-3, 8], size: [12, 9] },
		{ part: "box", of: "light", shade: 7, glows: true, at: [20, 14], size: [2, 3] },
		...wheel(-9, 20, "light", 0),
		...wheel(14, 11, "light", 0),
		{
			part: "ring",
			of: "$paint",
			shade: 4,
			at: [-9, 10],
			size: [24, 24],
			thick: 2,
			from: 30,
			to: 140,
		},
	],
};
