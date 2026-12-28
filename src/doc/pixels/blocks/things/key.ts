import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const KEY: IBlockRecipe = {
	id: "key",
	name: "Key",
	tags: "unlock door gold",
	outline: 1.2,
	parts: [
		{ part: "ring", of: "light", shade: 4.6, at: [0, 12], size: [10, 10], thick: 3 },
		{
			part: "pixels",
			of: "light",
			rows: [
				"456....",
				"456....",
				"456....",
				"4566666",
				"4555555",
				"456.55.",
				"4566666",
				"4555555",
			],
			at: [2, 0],
		},
	],
};
