import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { legs, shirt, shoes, skin } from "./creatureParts";

export const OLD_PERSON: IBlockRecipe = {
	id: "old-person",
	name: "Old person",
	tags: "grandmother grandfather elder cane people senior",
	outline: 0.8,
	picks: { top: "wood|cloth|leaf|bloom|earth", legs: "earth|metal|wood" },
	parts: [
		legs("$legs", 2.6),
		shoes,
		shirt("$top", 3.4),
		{
			part: "pixels",
			of: "$top",
			shade: 4.8,
			at: [0, 6],
			rows: [
				"...4....4...",
				"....4..4....",
				".....44.....",
				".....44.....",
				".....44.....",
				".....44.....",
			],
		},
		skin,
		{ part: "pixels", of: "stone", shade: 6.4, at: [0, 17], rows: ["...44..44..."] },
		{
			part: "pixels",
			of: "stone",
			shade: 6.4,
			at: [0, 16],
			rows: ["...444444...", ".4444444444.", ".444....444.", ".44......44.", ".44......44."],
		},
		{
			part: "pixels",
			of: "stone",
			shade: 6.4,
			chance: 0.5,
			at: [0, 11],
			rows: ["...444444...", "..44433444..", "...444444...", "....4444...."],
		},
		{ part: "ball", of: "stone", shade: 6.4, chance: 0.5, at: [0, 22], size: [6, 4] },
		{ part: "bar", of: "wood", shade: 3.4, from: [7, 0], to: [7, 9] },
		{ part: "bar", of: "wood", shade: 3.4, from: [5, 9], to: [8, 9] },
	],
};
