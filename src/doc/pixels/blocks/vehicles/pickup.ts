import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const PICKUP: IBlockRecipe = {
	id: "pickup",
	name: "Pickup truck",
	tags: "car farm cargo bed",
	outline: 0.7,
	picks: { paint: "brick|leaf|cloth|sand|water" },
	parts: [
		{ part: "ball", of: "sand", shade: 5, texture: "thatch", at: [-14, 13], size: [15, 9] },
		{
			part: "shape",
			of: "$paint",
			points: [
				[-24, 4],
				[-24, 13],
				[-4, 13],
				[-3, 21],
				[6, 21],
				[12, 13],
				[22, 12],
				[24, 9],
				[24, 4],
			],
		},
		{ part: "box", of: "$paint", shade: 2.8, at: [0, 4], size: [47, 3], isFlat: true },
		{ part: "box", of: "$paint", shade: 5.4, at: [-14, 12], size: [20, 1], isFlat: true },
		{ part: "bar", of: "$paint", shade: 2.6, from: [-4, 5], to: [-4, 13] },
		{
			part: "shape",
			of: "sky",
			shade: 5,
			points: [
				[-1, 13],
				[0, 19],
				[5, 19],
				[10, 13],
			],
		},
		{ part: "bar", of: "sky", shade: 7, from: [2, 14], to: [5, 18] },
		{ part: "box", of: "metal", shade: 5, at: [1, 10], size: [2, 1] },
		{ part: "box", of: "light", shade: 7, glows: true, at: [22.5, 8], size: [3, 3] },
		{ part: "box", of: "bloom", shade: 3, glows: true, at: [-23, 8], size: [2, 3] },
		{ part: "box", of: "metal", shade: 4, at: [0, 3], size: [49, 2] },
		...wheel(-14, 11),
		...wheel(15, 11),
	],
};
