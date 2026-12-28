import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHILI: IBlockRecipe = {
	id: "chili",
	name: "Chili",
	tags: "pepper hot spicy red",
	outline: 1.2,
	parts: [
		{
			part: "pixels",
			of: "brick",
			key: { g: ["leaf", 4], h: ["leaf", 6] },
			rows: [
				"............gg",
				"...........gh.",
				".......gggghh.",
				"......ggggghhh",
				"......34g55hh.",
				".....334455564",
				".....334455574",
				"....3344555644",
				"....334455564.",
				"...334445554..",
				"..33444555....",
				".3344444......",
				"33344.........",
			],
		},
	],
};
