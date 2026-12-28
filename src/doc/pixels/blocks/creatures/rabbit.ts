import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const RABBIT: IBlockRecipe = {
	id: "rabbit",
	name: "Rabbit",
	tags: "bunny hare animal pet",
	outline: 0.8,
	picks: { coat: "stone|wood|sand|metal" },
	parts: [
		{
			part: "pixels",
			of: "$coat",
			shade: [4, 5.6],
			rows: [
				".....44.44...",
				".....4p.44...",
				".....4p.44...",
				".....4p444...",
				".....444444..",
				".....4444k44.",
				".....444444p.",
				"...444444455.",
				"..4444444444.",
				".4444444444..",
				"5544334444444",
				"5543444344.44",
				".54444444.44.",
				"..4444433.33.",
			],
			key: { ...K, p: ["bloom", 5.4] },
		},
	],
};
