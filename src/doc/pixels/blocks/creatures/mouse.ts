import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const MOUSE: IBlockRecipe = {
	id: "mouse",
	name: "Mouse",
	tags: "rat animal small rodent",
	outline: 0.7,
	picks: { coat: "stone|wood|metal" },
	parts: [
		{
			part: "pixels",
			of: "$coat",
			shade: [4.4, 5.6],
			rows: [
				"..........44..",
				"p........4pp4.",
				"p...4444.4pp4.",
				"pp.44444444444",
				"pp44444444k44p",
				".p444444444444",
				"...33.33..33..",
			],
			key: { ...K, p: ["bloom", 5.4] },
		},
	],
};
