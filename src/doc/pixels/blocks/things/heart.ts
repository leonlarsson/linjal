import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HEART: IBlockRecipe = {
	id: "heart",
	name: "Heart",
	tags: "life health love",
	outline: 1.4,
	parts: [
		{
			part: "pixels",
			of: "bloom",
			rows: [
				"..333...444..",
				".34444.45554.",
				"3444444455774",
				"3444444455574",
				"3344444445554",
				".33444444554.",
				"..334444454..",
				"...3344444...",
				"....33444....",
				".....334.....",
				"......3......",
			],
		},
	],
};
