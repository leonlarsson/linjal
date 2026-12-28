import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const FIRE_TRUCK: IBlockRecipe = {
	id: "fire-truck",
	name: "Fire truck",
	tags: "engine emergency ladder rescue red siren",
	outline: 0.7,
	lamp: { at: [24, 28], reach: 18 },
	parts: [
		{ part: "box", of: "cloth", shade: 5, glows: true, at: [23, 25], size: [6, 3] },
		{ part: "box", of: "brick", shade: 3.4, at: [-8, 4], size: [48, 18] },
		{
			part: "shape",
			of: "brick",
			shade: 3.4,
			points: [
				[14, 4],
				[14, 26],
				[27, 26],
				[32, 15],
				[32, 4],
			],
		},
		{ part: "box", of: "stone", shade: 6.4, at: [0, 11], size: [62, 2], isFlat: true },
		{
			part: "box",
			of: "metal",
			shade: 4.6,
			at: [-24, 13],
			size: [9, 7],
			repeat: { times: 3, by: [11, 0] },
			texture: { layout: { kind: "rows", heights: [2], widths: [99] }, joint: 1.4 },
		},
		{
			part: "shape",
			of: "sky",
			shade: 5,
			points: [
				[18, 14],
				[18, 24],
				[26, 24],
				[30, 14],
			],
		},
		{ part: "bar", of: "sky", shade: 7, from: [20, 16], to: [24, 22] },
		{ part: "bar", of: "stone", shade: 6, from: [-32, 24], to: [12, 27] },
		{ part: "bar", of: "stone", shade: 6, from: [-32, 28], to: [12, 31] },
		{
			part: "bar",
			of: "stone",
			shade: 5,
			from: [-30, 24],
			to: [-30, 29],
			repeat: { times: 9, by: [5, 0.35] },
		},
		{ part: "box", of: "metal", shade: 3, at: [2, 22], size: [6, 5] },
		{ part: "box", of: "light", shade: 7, glows: true, at: [30.5, 8], size: [3, 3] },
		{ part: "box", of: "metal", shade: 5, at: [0, 3], size: [66, 2] },
		...wheel(-19, 12),
		...wheel(21, 12),
	],
};
