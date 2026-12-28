import { type IBlockRecipe, type TPart } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

const lying = (
	of: string,
	shade: number,
	right: number,
	up: number,
	wide: number,
	high: number,
): TPart[] => [
	{ part: "box", of, shade, at: [right, up], size: [wide, high], isFlat: true, faces: [0, 0.6] },
	{ part: "box", of, shade, at: [right, up + high * 0.3], size: [wide, high * 0.7], isFlat: true },
	{
		part: "box",
		of,
		shade,
		at: [right, up + high * 0.6],
		size: [wide, high * 0.4],
		isFlat: true,
		faces: [0, -0.5],
	},
	{
		part: "box",
		of,
		shade: shade + 1,
		at: [right, up + high * 0.75],
		size: [wide, 1],
		isFlat: true,
		faces: [0, -0.5],
	},
];

export const STEAM_ENGINE: IBlockRecipe = {
	id: "steam-engine",
	name: "Steam engine",
	tags: "train locomotive railway",
	outline: 0.6,
	lamp: { at: [28, 27], reach: 14 },
	picks: { paint: "leaf|cloth|brick|metal" },
	parts: [
		{
			part: "puff",
			of: "stone",
			shade: 5.6,
			at: [[16, 19], 37],
			size: [
				[14, 18],
				[9, 12],
			],
		},
		{ part: "tube", of: "metal", shade: 2, at: [19, 24], size: [5, 13], top: 7 },
		{ part: "box", of: "metal", shade: 3, at: [19, 36], size: [9, 2] },
		{ part: "ball", of: "light", shade: 4, at: [6, 26], size: [8, 9], keeps: "top" },
		{ part: "ball", of: "light", shade: 4, at: [-5, 26], size: [6, 7], keeps: "top" },
		...lying("$paint", 3, 7, 11, 38, 15),
		{
			part: "box",
			of: "light",
			shade: 4,
			at: [0, 11],
			size: [1, 15],
			repeat: { times: 2, by: [11, 0] },
		},
		{ part: "box", of: "metal", shade: 2, at: [24, 11], size: [6, 16], round: 1 },
		{ part: "box", of: "metal", shade: 3, at: [28, 24], size: [4, 5] },
		{ part: "box", of: "light", shade: 7, glows: true, at: [30, 25], size: [2, 3] },
		{ part: "box", of: "$paint", shade: 3.4, at: [-19, 9], size: [17, 23] },
		{ part: "box", of: "sky", shade: 5, at: [-19, 20], size: [9, 8] },
		{ part: "box", of: "$paint", shade: 2.4, at: [-19, 32], size: [22, 2] },
		{ part: "box", of: "brick", shade: 3, at: [0, 8], size: [58, 3] },
		{
			part: "shape",
			of: "brick",
			shade: 3,
			points: [
				[26, 9],
				[36, 1],
				[26, 1],
			],
		},
		...wheel(-20, 13, "brick", 0),
		...wheel(-5, 13, "brick", 0),
		...wheel(9, 13, "brick", 0),
		...wheel(22, 8, "brick", 0),
		{ part: "bar", of: "metal", shade: 5.4, from: [-20, 5], to: [10, 5], thick: 2 },
	],
};
