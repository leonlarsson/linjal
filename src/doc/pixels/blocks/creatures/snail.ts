import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const SNAIL: IBlockRecipe = {
	id: "snail",
	name: "Snail",
	tags: "animal garden slow shell slug",
	outline: 0.7,
	picks: { shell: "brick|wood|bloom|cloth" },
	parts: [
		{
			part: "pixels",
			of: "sand",
			shade: 4.6,
			at: [1, 0],
			rows: [
				"...............4..4.",
				"...............4..4.",
				"...............4.4..",
				"..............44444.",
				"..............444k4.",
				"..............44444.",
				".............44444..",
				"...44444444444444...",
				".444444444444444....",
				"44333333333333......",
			],
			key: K,
		},
		{ part: "ball", of: "$shell", shade: 4, at: [-1, 8.5], size: [14, 14] },
		{
			part: "ring",
			of: "$shell",
			shade: 2.2,
			at: [-0.5, 8],
			size: [9, 9],
			thick: 1.4,
			from: -60,
			to: 250,
		},
		{ part: "ring", of: "$shell", shade: 2.2, at: [0, 8.5], size: [4, 4] },
	],
};
