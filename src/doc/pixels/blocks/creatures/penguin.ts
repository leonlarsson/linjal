import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const PENGUIN: IBlockRecipe = {
	id: "penguin",
	name: "Penguin",
	tags: "bird animal arctic winter ice",
	outline: 0.4,
	parts: [
		{
			part: "pixels",
			of: "metal",
			shade: 2,
			rows: [
				"...44444...",
				"..4444444..",
				"..4ww4ww4..",
				"..4wkwkw4..",
				"..4wwoww4..",
				"..44ooo44..",
				".4445w5444.",
				"4444www4444",
				"444wwwww444",
				"4.4wwwww4.4",
				"4.4wwwww4.4",
				"..4wwwww4..",
				"..44www44..",
				"...44444...",
				"..ooo.ooo..",
			],
			key: { ...K, o: ["light", 4] },
		},
	],
};
