import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SPACE_ROCKET: IBlockRecipe = {
	id: "space-rocket",
	name: "Rocket",
	tags: "space ship launch moon fly",
	outline: 0.5,
	picks: { trim: "brick|cloth|light" },
	lamp: { at: [0, 5], reach: 34 },
	parts: [
		{ part: "flame", at: [0, 0], size: [9, 13] },
		{
			part: "shape",
			of: "$trim",
			shade: 3,
			points: [
				[-6, 28],
				[-15, 16],
				[-15, 7],
				[-6, 14],
			],
		},
		{
			part: "shape",
			of: "$trim",
			points: [
				[6, 28],
				[15, 16],
				[15, 7],
				[6, 14],
			],
		},
		{ part: "tube", of: "metal", shade: 2, at: [0, 9], size: [10, 4], top: 7 },
		{ part: "tube", of: "stone", shade: 5.4, at: [0, 12], size: [13, 30], bulge: 2, top: 11 },
		{ part: "tube", of: "$trim", at: [0, 42], size: [11, 13], top: 0, bulge: 1.4 },
		{ part: "ball", of: "$trim", at: [0, 32], size: [9, 9] },
		{ part: "ball", of: "sky", shade: 4.6, at: [0, 32], size: [6, 6] },
		{ part: "tube", of: "$trim", at: [0, 15], size: [14.5, 2] },
		{ part: "box", of: "$trim", shade: 4.6, at: [0, 7], size: [2, 14] },
	],
};
