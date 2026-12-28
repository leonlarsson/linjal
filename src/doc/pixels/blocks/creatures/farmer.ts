import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { HAIRS, hair, legs, shirt, shoes, skin } from "./creatureParts";

export const FARMER: IBlockRecipe = {
	id: "farmer",
	name: "Farmer",
	tags: "people person farm straw hat pitchfork",
	outline: 0.8,
	picks: { hair: HAIRS, top: "brick|light|bloom|stone" },
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [7, 0], to: [7, 20] },
		{
			part: "pixels",
			of: "metal",
			shade: 5,
			at: [8, 20],
			rows: ["4.4.4", "4.4.4", "4.4.4", "44444"],
		},
		shoes,
		shirt("$top", 4),
		legs("cloth", 3),
		{
			part: "pixels",
			of: "cloth",
			shade: 3.4,
			at: [0, 6],
			rows: [
				"...4....4...",
				"...4....4...",
				"...444444...",
				"...4y44y4...",
				"...444444...",
				"..44444444..",
			],
			key: { y: ["light", 5] },
		},
		skin,
		hair,
		{
			part: "pixels",
			of: "sand",
			shade: 5,
			at: [0, 18],
			rows: [
				"....444444....",
				"...44444444...",
				"...bbbbbbbb...",
				"44444444444444",
				".333333333333.",
			],
			key: { b: ["brick", 3] },
		},
	],
};
