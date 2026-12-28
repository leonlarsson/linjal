import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const DUCK: IBlockRecipe = {
	id: "duck",
	name: "Duck",
	tags: "bird pond animal mallard water",
	outline: 0.7,
	picks: { head: "leaf|sand|light" },
	parts: [
		{
			part: "pixels",
			of: "wood",
			shade: 4.8,
			rows: [
				"4............",
				"44..444444...",
				".444433334444",
				".4443355344444",
				"..4444444444.",
				"...44444444..",
				".....o..o....",
				".....oo.oo...",
			],
			key: { o: ["light", 3] },
		},
		{
			part: "pixels",
			of: "$head",
			shade: 3.6,
			at: [4.5, 6],
			rows: [".444...", "44444..", "44k44..", "44444oo", ".444oo.", ".www..."],
			key: { ...K, o: ["light", 4] },
		},
	],
};
