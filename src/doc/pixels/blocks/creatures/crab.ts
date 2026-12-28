import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const CRAB: IBlockRecipe = {
	id: "crab",
	name: "Crab",
	tags: "sea animal beach claws shellfish",
	outline: 0.7,
	parts: [
		{
			part: "pixels",
			of: "brick",
			shade: 4.4,
			rows: [
				".44.4..........4.44.",
				"444.44........44.444",
				"44444..w....w..44444",
				".444...k....k...444.",
				"..44...4....4...44..",
				"..44.4455555544.44..",
				"...444455555544444..",
				"....444444444444....",
				"..44444k4444k44444..",
				".4..444422224444..4.",
				"...444444444444444..",
				"..4..3333333333..4..",
				"..4.4.4......4.4.4..",
				"....4.4......4.4....",
			],
			key: K,
		},
	],
};
