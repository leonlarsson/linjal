import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PENNANT: IBlockRecipe = {
	id: "pennant",
	name: "Small flag",
	tags: "banner pole goal mark",
	outline: 1,
	sways: 1,
	picks: { flag: "brick|cloth|leaf|light" },
	parts: [
		{ part: "box", of: "wood", shade: 4, at: [-6, 0], size: [2, 23] },
		{ part: "ball", of: "light", shade: 5, at: [-6, 23], size: [4, 4] },
		{
			part: "pixels",
			at: [2, 11],
			of: "$flag",
			rows: [
				"455.........",
				"44555554....",
				"44455555544.",
				"444445555543",
				"44444455555.",
				"4444444455..",
				"33444444....",
				"33344.......",
				"33..........",
			],
		},
	],
};
