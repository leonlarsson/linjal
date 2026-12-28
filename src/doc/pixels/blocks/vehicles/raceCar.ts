import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const RACE_CAR: IBlockRecipe = {
	id: "race-car",
	name: "Race car",
	tags: "racing fast sport formula",
	outline: 0.7,
	picks: { paint: "brick|cloth|leaf|light" },
	parts: [
		{ part: "bar", of: "metal", shade: 2.4, from: [-21, 6], to: [-23, 15], thick: 2 },
		{ part: "box", of: "$paint", shade: 3.4, at: [-23, 14], size: [12, 3] },
		{ part: "ball", of: "stone", shade: 6.4, at: [1, 14], size: [8, 8] },
		{ part: "box", of: "metal", shade: 0.6, at: [3, 13], size: [4, 2] },
		{
			part: "shape",
			of: "$paint",
			points: [
				[-24, 3],
				[-24, 9],
				[-10, 17],
				[-5, 16],
				[-4, 11],
				[6, 11],
				[12, 10],
				[30, 5],
				[30, 3],
			],
		},
		{ part: "box", of: "$paint", shade: 2.6, at: [2, 2], size: [52, 3], isFlat: true },
		{ part: "bar", of: "stone", shade: 7, from: [6, 8], to: [27, 5] },
		{ part: "box", of: "$paint", shade: 3.4, at: [29, 1], size: [7, 3] },
		{ part: "ball", of: "stone", shade: 7, at: [-7, 9], size: [8, 8] },
		{
			part: "pixels",
			of: "metal",
			shade: 1,
			at: [-7, 6],
			rows: [".4.", "44.", ".4.", ".4.", "444"],
		},
		...wheel(-17, 13),
		...wheel(17, 12),
	],
};
