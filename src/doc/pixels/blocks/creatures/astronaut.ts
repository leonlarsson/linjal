import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { legs, SHOES, shirt } from "./creatureParts";

export const ASTRONAUT: IBlockRecipe = {
	id: "astronaut",
	name: "Astronaut",
	tags: "people person space suit helmet moon",
	outline: 0.8,
	picks: { trim: "brick|cloth|light" },
	parts: [
		{ part: "box", of: "stone", shade: 4.4, at: [0, 6], size: [15, 11], round: 2 },
		legs("stone", 6),
		{ part: "pixels", of: "metal", shade: 3, rows: SHOES },
		shirt("stone", 6),
		{
			part: "pixels",
			of: "$trim",
			at: [0, 5],
			rows: [
				".44......44.",
				"............",
				"............",
				"............",
				"............",
				"44........44",
				"44........44",
			],
		},
		{
			part: "pixels",
			at: [0, 7],
			of: "metal",
			shade: 2,
			rows: ["444444", "4r4g44", "444444"],
			key: { r: ["bloom", 5, true], g: ["leaf", 6, true] },
		},
		{ part: "ball", of: "stone", shade: 6, at: [0, 18], size: [14, 13] },
		{ part: "box", of: "metal", shade: 1.4, at: [0.5, 14], size: [10, 8], round: 3 },
		{ part: "ball", of: "light", shade: 3.6, at: [0.5, 18], size: [8, 6] },
		{ part: "bar", of: "light", shade: 7, from: [2, 20], to: [3, 18], thick: 1 },
	],
};
