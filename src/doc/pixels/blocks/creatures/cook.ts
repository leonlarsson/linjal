import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { HAIRS, hair, legs, shirt, shoes, skin } from "./creatureParts";

export const COOK: IBlockRecipe = {
	id: "cook",
	name: "Cook",
	tags: "people person chef kitchen baker hat",
	outline: 0.8,
	picks: { hair: HAIRS, legs: "metal|cloth", scarf: "brick|cloth|leaf" },
	parts: [
		legs("$legs", 2.4),
		shoes,
		shirt("stone", 6),
		{
			part: "pixels",
			of: "metal",
			shade: 2,
			at: [0, 7],
			rows: ["....4..4....", "............", "....4..4....", "............", "....4..4...."],
		},
		{
			part: "pixels",
			of: "stone",
			shade: 7,
			at: [0, 2],
			rows: ["...444444...", "...444444...", "...444444...", "...444444..."],
		},
		skin,
		hair,
		{
			part: "pixels",
			of: "$hair",
			shade: 2,
			chance: 0.6,
			at: [0, 14],
			rows: ["..4.44.4..", "..444444.."],
		},
		{ part: "box", of: "$scarf", at: [0, 12], size: [6, 2] },
		{
			part: "pixels",
			of: "stone",
			shade: 6.6,
			at: [0, 19],
			rows: [
				"..444.4444..",
				".44444444444",
				"444444444444",
				"444444444444",
				".4443443444.",
				"..44444444..",
				"..33333333..",
			],
		},
		{ part: "bar", of: "metal", shade: 3, from: [6, 6], to: [10, 8], thick: 1 },
		{ part: "ball", of: "metal", shade: 2.6, at: [13, 8.5], size: [9, 4] },
		{
			part: "pixels",
			of: "stone",
			shade: 7,
			at: [13, 9],
			rows: ["..yy..", "444444"],
			key: { y: ["light", 5] },
		},
	],
};
