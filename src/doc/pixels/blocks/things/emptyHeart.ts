import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const EMPTY_HEART: IBlockRecipe = {
	id: "empty-heart",
	name: "Empty heart",
	tags: "life health gone",
	outline: 1.4,
	parts: [
		{
			part: "pixels",
			of: "metal",
			rows: [
				"..333...333..",
				".32223.32223.",
				"3222222222223",
				"3222222222223",
				"3222222222223",
				".32222222223.",
				"..322222223..",
				"...3222223...",
				"....32223....",
				".....323.....",
				"......3......",
			],
		},
	],
};
