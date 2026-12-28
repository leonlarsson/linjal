import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { CLOTHES, HAIRS, K } from "./creatureParts";

export const CHILD: IBlockRecipe = {
	id: "child",
	name: "Child",
	tags: "kid boy girl person people small",
	outline: 0.8,
	picks: { hair: HAIRS, top: CLOTHES, legs: "cloth|earth|water|leaf" },
	parts: [
		{
			part: "pixels",
			of: "$top",
			shade: 4.4,
			at: [0, 3],
			rows: ["..444444..", ".44444444.", "4424444244", "..444444.."],
		},
		{ part: "pixels", of: "$legs", shade: 3, at: [0, 1], rows: ["..444444..", "..44..44.."] },
		{ part: "pixels", of: "wood", shade: 1.6, rows: [".444..444."] },
		{
			part: "pixels",
			of: "skin",
			shade: [2.2, 5],
			at: [0, 3],
			rows: [
				"..555555..",
				".55555555.",
				".55k55k55.",
				".55k55k55.",
				".55555555.",
				"..444444..",
				"..........",
				"..........",
				"..........",
				"44......44",
			],
			key: K,
		},
		{
			part: "pixels",
			of: "$hair",
			shade: [1.2, 3],
			at: [0, 11],
			rows: ["...4444...", "..455554..", ".44444444.", "4443444344", "44......44"],
		},
		{
			part: "pixels",
			of: "$hair",
			shade: 2.4,
			chance: 0.5,
			at: [0, 7],
			rows: ["4..........4", "44........44", "44........44", "4..........4"],
		},
		{ part: "bar", of: "metal", shade: 3, chance: 0.4, from: [5, 4], to: [9, 17] },
	],
};
