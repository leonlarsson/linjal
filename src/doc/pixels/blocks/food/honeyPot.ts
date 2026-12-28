import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HONEY_POT: IBlockRecipe = {
	id: "honey-pot",
	name: "Honey pot",
	tags: "jar bee sweet",
	outline: 1,
	parts: [
		{ part: "tube", of: "brick", shade: 3.6, size: [11, 12], bulge: 2 },
		{ part: "tube", of: "brick", shade: 4.8, at: [0, 12], size: [12, 3] },
		{
			part: "pixels",
			at: [0, 6],
			of: "light",
			rows: [
				"..444555566..",
				".44445555566.",
				".4444.555.66.",
				"..44..555..6.",
				"..44...5.....",
				"...4...5.....",
				".......5.....",
			],
		},
		{ part: "bar", of: "wood", shade: 4.6, from: [2, 14], to: [7, 20], thick: 2 },
		{ part: "ball", of: "wood", shade: 5, at: [7, 20], size: [4, 4] },
	],
};
