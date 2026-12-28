import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const SKELETON: IBlockRecipe = {
	id: "skeleton",
	name: "Skeleton",
	tags: "bones monster undead halloween skull",
	outline: 0.5,
	parts: [
		{
			part: "pixels",
			of: "stone",
			shade: 6.4,
			rows: [
				"...444444...",
				"..44444444..",
				"..44444444..",
				"..4kk44kk4..",
				"..4kk44kk4..",
				"..444kk444..",
				"...444444...",
				"...4k44k4...",
				"....3333....",
				".....44.....",
				".4444444444.",
				"4..443344..4",
				"4....44....4",
				"4..444444..4",
				"4....44....4",
				"44..4444..44",
				"4....44....4",
				"4..444444..4",
				"...4.33.4...",
				"...4....4...",
				"...4....4...",
				"...4....4...",
				"..44....44..",
			],
			key: K,
		},
	],
};
