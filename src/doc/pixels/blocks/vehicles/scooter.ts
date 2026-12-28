import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const SCOOTER: IBlockRecipe = {
	id: "scooter",
	name: "Scooter",
	tags: "moped vespa ride motor city",
	outline: 0.7,
	picks: { paint: "water|bloom|leaf|sand|brick" },
	parts: [
		{ part: "bar", of: "metal", shade: 4, from: [12, 5], to: [8, 20], thick: 2 },
		...wheel(-10, 8, "metal", 0),
		...wheel(12, 8, "metal", 0),
		{
			part: "shape",
			of: "$paint",
			shade: 4.4,
			points: [
				[-17, 5],
				[-16, 12],
				[-3, 12],
				[-2, 6],
				[3, 6],
				[7, 18],
				[10, 18],
				[9, 4],
				[-4, 3],
			],
		},
		{ part: "ball", of: "$paint", shade: 4, at: [-10, 7], size: [15, 11], keeps: "top" },
		{ part: "box", of: "wood", shade: 2.4, at: [-9, 12], size: [14, 3], round: 1 },
		{ part: "ball", of: "$paint", shade: 4.6, at: [12, 6], size: [11, 8], keeps: "top" },
		{ part: "bar", of: "metal", shade: 2, from: [5, 20], to: [9, 21], thick: 2 },
		{ part: "ball", of: "light", shade: 7, glows: true, at: [10.5, 18], size: [4, 4] },
		{ part: "box", of: "bloom", shade: 3, glows: true, at: [-16, 9], size: [2, 2] },
	],
};
