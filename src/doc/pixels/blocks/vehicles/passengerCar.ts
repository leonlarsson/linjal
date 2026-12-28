import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel, windows } from "./vehicleParts";

export const PASSENGER_CAR: IBlockRecipe = {
	id: "passenger-car",
	name: "Railway carriage",
	tags: "train passenger wagon coach rail",
	outline: 0.6,
	picks: { paint: "brick|leaf|cloth" },
	parts: [
		{ part: "box", of: "metal", shade: 2.6, at: [0, 30], size: [60, 4], round: 2 },
		{ part: "box", of: "$paint", shade: 3.4, at: [0, 8], size: [58, 23] },
		{ part: "box", of: "sand", shade: 5.4, at: [0, 17], size: [56, 12], isFlat: true },
		...windows(-17, 19, [7, 8], 5, 9),
		{ part: "box", of: "wood", shade: 3, at: [-25, 9], size: [5, 19], isMirrored: true },
		{
			part: "box",
			of: "sky",
			shade: 5,
			at: [-25, 20],
			size: [3, 6],
			isMirrored: true,
			isFlat: true,
		},
		{ part: "box", of: "light", shade: 5, at: [0, 14], size: [46, 1], isFlat: true },
		{ part: "box", of: "metal", shade: 2, at: [0, 5], size: [64, 3] },
		...wheel(-22, 8, "metal", 0),
		...wheel(-12, 8, "metal", 0),
		...wheel(12, 8, "metal", 0),
		...wheel(22, 8, "metal", 0),
	],
};
