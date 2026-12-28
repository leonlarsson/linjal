import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { HAIRS, hair, LONG, legs, shirt, skin } from "./creatureParts";

export const UMBRELLA_PERSON: IBlockRecipe = {
	id: "umbrella-person",
	name: "Person with an umbrella",
	tags: "people rain weather walking coat",
	outline: 0.7,
	picks: { hair: HAIRS, coat: "light|cloth|brick|sand", shade: "bloom|cloth|leaf|brick|water" },
	parts: [
		legs("metal", 2),
		{
			part: "pixels",
			of: "leaf|light|bloom|metal",
			shade: 3,
			rows: ["..444..444..", "..444..444..", ".4444..4444."],
		},
		shirt("$coat", 4),
		{
			part: "pixels",
			of: "$coat",
			shade: 4,
			at: [0, 3],
			rows: ["..44422444..", ".4444224444.", ".4444224444.", ".3333223333."],
		},
		skin,
		hair,
		{ part: "pixels", of: "$hair", shade: 2.4, chance: 0.5, at: [0, 12], rows: LONG },
		{ part: "bar", of: "metal", shade: 4, from: [6, 5], to: [6, 27] },
		{ part: "ball", of: "$shade", shade: 4.2, at: [5, 24], size: [32, 22], keeps: "top" },
		{
			part: "ball",
			of: "$shade",
			shade: 2.4,
			at: [-7.5, 24],
			size: [8, 5],
			keeps: "top",
			repeat: { times: 4, by: [8.4, 0] },
		},
		{ part: "bar", of: "$shade", shade: 2.8, from: [5, 34], to: [1, 26] },
		{ part: "bar", of: "$shade", shade: 2.8, from: [5, 34], to: [10, 26] },
		{ part: "box", of: "metal", shade: 4, at: [5, 35], size: [1, 3] },
	],
};
