import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { wheel } from "./vehicleParts";

export const VAN: IBlockRecipe = {
	id: "van",
	name: "Delivery van",
	tags: "car transport post parcel",
	outline: 0.7,
	picks: { paint: "stone|cloth|light|leaf|water", mark: "brick|bloom|light" },
	parts: [
		{
			part: "shape",
			of: "$paint",
			shade: 5,
			points: [
				[-24, 3],
				[-24, 23],
				[-22, 25],
				[11, 25],
				[18, 14],
				[24, 12],
				[25, 9],
				[25, 3],
			],
		},
		{ part: "box", of: "$paint", shade: 3.6, at: [0, 3], size: [48, 4], isFlat: true },
		{ part: "bar", of: "$paint", shade: 3.6, from: [5, 7], to: [5, 24] },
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
		{ part: "bar", of: "sky", shade: 7, from: [8, 16], to: [11, 20] },
		{ part: "box", of: "$mark", shade: 4, at: [-10, 12], size: [14, 6], isFlat: true },
		{
			part: "pixels",
			of: "stone",
			shade: 7,
			at: [-10, 13],
			rows: ["......4..", "44444444.", "444444444", "......4.."],
		},
		{ part: "box", of: "light", shade: 7, glows: true, at: [23.5, 8], size: [3, 3] },
		{ part: "box", of: "bloom", shade: 3, glows: true, at: [-23, 9], size: [2, 4] },
		{ part: "box", of: "metal", shade: 3, at: [0, 2], size: [51, 2] },
		...wheel(-14, 10),
		...wheel(15, 10),
	],
};
