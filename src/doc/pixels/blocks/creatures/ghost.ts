import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const GHOST: IBlockRecipe = {
	id: "ghost",
	name: "Ghost",
	tags: "spirit spooky halloween haunt monster",
	outline: 0.8,
	floats: true,
	bobs: 2,
	lamp: { at: [0, 11], reach: 18 },
	parts: [
		{
			part: "pixels",
			of: "sky",
			shade: 6.4,
			rows: [
				"......44444.....",
				"....445555544...",
				"...44555555544..",
				"...45555555554..",
				"..445kk555kk54..",
				"..445kk555kk544.",
				"..445kk555kk544.",
				"4.44555555555444",
				"4444555kkk555444",
				".444555kkk55544.",
				"..444555k555544.",
				"...4455555554...",
				"...4445555544...",
				"...34445554443..",
				"...344444444443.",
				"...33443344433..",
				"....33..333..3..",
				".....3...3......",
			],
			key: K,
		},
	],
};
