import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { HAIRS, hair, legs, shirt, shoes, skin } from "./creatureParts";

export const SITE_WORKER: IBlockRecipe = {
	id: "site-worker",
	name: "Construction worker",
	tags: "people person builder hard hat vest shovel",
	outline: 0.8,
	picks: { hair: HAIRS, hat: "light|stone|cloth" },
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [8, 5], to: [8, 19] },
		{
			part: "pixels",
			of: "metal",
			shade: 4.4,
			at: [8, 0],
			rows: [".4.", "444", "444", "444", ".4."],
		},
		{ part: "box", of: "wood", shade: 4, at: [8, 19], size: [4, 1] },
		legs("cloth", 2.4),
		shoes,
		shirt("cloth", 3.4),
		{
			part: "pixels",
			of: "brick",
			shade: 5.4,
			at: [0, 6],
			rows: [
				"..444..444..",
				"..444..444..",
				"..444..444..",
				"..yyyyyyyy..",
				"..44444444..",
				"..yyyyyyyy..",
				"..44444444..",
			],
			key: { y: ["light", 6] },
		},
		skin,
		hair,
		{
			part: "pixels",
			of: "$hat",
			shade: 5,
			at: [0, 18],
			rows: ["....4554....", "..44455444..", "..44455444..", "..44455444..", ".333333333333"],
		},
	],
};
