import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TUMBLEWEED: IBlockRecipe = {
	id: "tumbleweed",
	name: "Tumbleweed",
	tags: "desert western dry ball bush",
	parts: [
		{
			part: "ball",
			of: "wood",
			shade: 3,
			texture: {
				layout: { kind: "cells", size: [4, 4], jitter: 1 },
				joint: -2,
				relief: 0,
				vary: 0.6,
			},
			at: [0.5, 8],
			size: [17, 17],
		},
		{ part: "ring", of: "sand", shade: 4.6, at: [0, 8], size: [18, 10], thick: 1 },
		{ part: "ring", of: "sand", shade: 5, at: [1, 8], size: [10, 18], thick: 1 },
		{ part: "ring", of: "sand", shade: 3.6, at: [0, 8], size: [19, 18], thick: 1 },
	],
};
