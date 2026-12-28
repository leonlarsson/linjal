import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const PERCHED_BIRD: IBlockRecipe = {
	id: "perched-bird",
	name: "Bird on a branch",
	tags: "robin songbird animal tree small",
	outline: 0.5,
	floats: true,
	picks: { coat: "cloth|wood|water|metal", breast: "brick|light|bloom" },
	parts: [
		{ part: "bar", of: "wood", shade: 3, from: [-16, 2], to: [15, 5], thick: 3, thin: 1 },
		{ part: "bar", of: "wood", shade: 3, from: [6, 4], to: [12, 10], thick: 1 },
		{ part: "ball", of: "leaf", shade: 4.4, at: [13, 11], size: [6, 4] },
		{ part: "ball", of: "leaf", shade: 4, at: [16, 6], size: [6, 4] },
		{ part: "ball", of: "leaf", shade: 3.4, at: [-9, 0], size: [5, 3] },
		{
			part: "pixels",
			of: "$breast",
			at: [-2, 5],
			rows: [
				".............",
				".............",
				".............",
				".............",
				".......4444..",
				"......44444..",
				".....444444..",
				".....44444...",
				"......333....",
			],
		},
		{
			part: "pixels",
			of: "$coat",
			at: [-2, 4],
			rows: [
				".......4444..",
				"......444444.",
				"......444k44o",
				".....4444444.",
				"....44444....",
				"...33344.....",
				"..333333.....",
				".3333333.....",
				"44.33333.....",
				"4.......o.o..",
			],
			key: { ...K, o: ["light", 3] },
		},
	],
};
