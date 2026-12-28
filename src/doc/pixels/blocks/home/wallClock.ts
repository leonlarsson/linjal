import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_CLOCK: IBlockRecipe = {
	id: "wall-clock",
	name: "Wall clock",
	tags: "time hours",
	outline: 1,
	floats: true,
	picks: { rim: "wood|brick|cloth" },
	parts: [
		{ part: "ball", of: "$rim", shade: 4, at: [0, 8], size: [17, 16] },
		{ part: "ball", of: "stone", shade: 6.6, at: [0, 8], size: [12, 12] },
		{
			part: "pixels",
			at: [0, 3],
			of: "metal",
			key: { r: ["brick", 4] },
			rows: [
				"....11....",
				".....1....",
				".....1....",
				".....1....",
				"1....1...1",
				"1....rrr.1",
				"..........",
				"..........",
				"..........",
				"....11....",
			],
		},
	],
};
