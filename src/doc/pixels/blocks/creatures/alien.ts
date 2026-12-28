import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const ALIEN: IBlockRecipe = {
	id: "alien",
	name: "Alien",
	tags: "space martian monster green visitor",
	outline: 0.7,
	picks: { skin: "leaf|leaf|water|bloom" },
	parts: [
		{
			part: "pixels",
			of: "$skin",
			shade: 4.6,
			rows: [
				"4............4",
				".4..........4.",
				"..4.444444.4..",
				"...44444444...",
				".444555555444.",
				".445555555544.",
				".4kkk5555kkk4.",
				".4kkwk55kkwk4.",
				".44kkk55kkk44.",
				"..44k5555k44..",
				"...44422444...",
				"....444444....",
				"......33......",
				"....444444....",
				"...44444444...",
				"..4.445544.4..",
				"..4.445544.4..",
				".44.445544.44.",
				"....444444....",
				"....44..44....",
				"....44..44....",
				"...444..444...",
			],
			key: K,
		},
	],
};
