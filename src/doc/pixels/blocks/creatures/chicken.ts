import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const CHICKEN: IBlockRecipe = {
	id: "chicken",
	name: "Chicken",
	tags: "hen farm bird animal egg",
	outline: 0.8,
	picks: { coat: "stone|stone|brick|wood" },
	parts: [
		{
			part: "pixels",
			of: "$coat",
			shade: [5.8, 6.6],
			rows: [
				".........rr...",
				"........rrr...",
				"........444...",
				"4.......44k4..",
				"44......4444oo",
				"444....44444r.",
				".4444444444.r.",
				".4443333444...",
				".444433344....",
				"..44444444....",
				"...444444.....",
				".....o..o.....",
				".....oo.oo....",
			],
			key: { ...K, r: ["bloom", 3], o: ["light", 3] },
		},
	],
};
