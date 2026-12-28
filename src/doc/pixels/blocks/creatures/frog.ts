import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const FROG: IBlockRecipe = {
	id: "frog",
	name: "Frog",
	tags: "toad pond animal green",
	outline: 0.7,
	picks: { coat: "leaf|leaf|pine|light" },
	parts: [
		{
			part: "pixels",
			of: "$coat",
			shade: 4.4,
			rows: [
				"..444....444..",
				".4wkw4..4wkw4.",
				".4wkw4444wkw4.",
				".444444444444.",
				"44444444444444",
				"42444444444424",
				".422222222224.",
				".445555555544.",
				"44455555555444",
				"44345555554344",
				"44334444443344",
				"444.44..44.444",
			],
			key: K,
		},
	],
};
