import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HALF_HEART: IBlockRecipe = {
	id: "half-heart",
	name: "Half heart",
	tags: "life health hurt",
	outline: 1.4,
	parts: [
		{
			part: "pixels",
			of: "bloom",
			key: { a: ["metal", 2], b: ["metal", 3] },
			rows: [
				"..333...bbb..",
				".34774.baaab.",
				"3477444aaaaab",
				"3474444aaaaab",
				"3344444aaaaab",
				".334444aaaab.",
				"..33444aaab..",
				"...3344aab...",
				"....334ab....",
				".....33b.....",
				"......3......",
			],
		},
	],
};
