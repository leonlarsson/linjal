import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const CARGO_TRUCK: IBlockRecipe = {
	id: "cargo-truck",
	name: "Truck",
	tags: "lorry transport cargo trailer",
	outline: 0.7,
	picks: { paint: "brick|cloth|leaf|light", load: "stone|water|sand" },
	parts: [
		{ part: "box", of: "metal", shade: 2, at: [0, 4], size: [66, 4] },
		{
			part: "box",
			of: "$load",
			shade: 5,
			at: [-10, 8],
			size: [46, 28],
			texture: {
				layout: { kind: "rows", heights: [4], widths: [60] },
				isTurned: true,
				joint: 0.8,
				relief: 0.4,
				vary: 0.1,
			},
		},
		{ part: "box", of: "$paint", at: [-10, 15], size: [46, 5], isFlat: true },
		{
			part: "shape",
			of: "$paint",
			points: [
				[16, 5],
				[16, 31],
				[28, 31],
				[33, 18],
				[35, 16],
				[35, 5],
			],
		},
		{ part: "box", of: "$paint", shade: 2.8, at: [25.5, 5], size: [19, 4], isFlat: true },
		{
			part: "shape",
			of: "sky",
			shade: 5,
			points: [
				[21, 18],
				[21, 28],
				[27, 28],
				[31, 18],
			],
		},
		{ part: "bar", of: "sky", shade: 7, from: [23, 20], to: [26, 26] },
		{ part: "box", of: "metal", shade: 5, at: [23, 15], size: [3, 1] },
		{ part: "box", of: "light", shade: 7, glows: true, at: [33.5, 9], size: [3, 3] },
		{ part: "box", of: "metal", shade: 4, at: [26, 3], size: [19, 2] },
		...wheel(-26, 11),
		...wheel(-14, 11),
		...wheel(25, 11),
	],
};
