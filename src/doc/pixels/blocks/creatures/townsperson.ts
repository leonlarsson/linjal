import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { CLOTHES, HAIRS, hair, LONG, legs, shirt, shoes, skin } from "./creatureParts";

export const TOWNSPERSON: IBlockRecipe = {
	id: "townsperson",
	name: "Person",
	tags: "man woman adult people villager grown",
	outline: 0.8,
	picks: { hair: HAIRS, top: CLOTHES, legs: "cloth|metal|earth|wood|leaf" },
	parts: [
		legs("$legs", 2.6),
		shoes,
		shirt("$top", 4.2),
		{
			part: "pixels",
			of: "$legs",
			shade: 3,
			chance: 0.4,
			at: [0, 2],
			rows: ["..44444444..", ".4444444444.", ".4434444344.", "444344443444"],
		},
		skin,
		hair,
		{ part: "pixels", of: "$hair", shade: 2.4, chance: 0.5, at: [0, 12], rows: LONG },
	],
};
