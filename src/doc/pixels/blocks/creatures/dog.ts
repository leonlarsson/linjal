import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const DOG: IBlockRecipe = {
	id: "dog",
	name: "Dog",
	tags: "pet puppy animal hound",
	outline: 0.9,
	picks: { coat: "wood|sand|metal|brick|stone" },
	parts: [
		{
			part: "pixels",
			of: "$coat",
			shade: [3.4, 5],
			rows: [
				"............4444...",
				"...........444444..",
				"4..........22444k4.",
				"44.........224444kk",
				".44........22444555",
				".444.......2245555.",
				"..4444444444rrrr...",
				"..444444444444y....",
				"..44444444444555...",
				"..4444444444555....",
				"..444333344455.....",
				"..444.33.444.33....",
				"..44..33..44.33....",
				"..444.333.444333...",
			],
			key: { ...K, r: ["bloom", 3], y: ["light", 5] },
		},
	],
};
