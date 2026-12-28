import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const SLIME: IBlockRecipe = {
	id: "slime",
	name: "Slime",
	tags: "monster blob jelly goo",
	outline: 0.8,
	picks: { goo: "leaf|water|bloom|light|cloth" },
	parts: [
		{
			part: "ball",
			of: "$goo",
			shade: 4,
			at: [0, 7],
			size: [
				[20, 23],
				[17, 21],
			],
			keeps: "top",
		},
		{ part: "ball", of: "$goo", shade: 3.6, at: [0, 6], size: [24, 12] },
		{ part: "bar", of: "$goo", shade: 7, from: [4, 14], to: [7, 11], thick: 2 },
		{
			part: "pixels",
			of: "metal",
			shade: 0,
			at: [0, 4],
			rows: ["w4....w4", "44....44", "44....44", "........", "..4..4..", "...44..."],
			key: K,
		},
	],
};
