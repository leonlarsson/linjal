import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GEODE: IBlockRecipe = {
	id: "geode",
	name: "Geode",
	tags: "crystal rock purple amethyst cut open",
	outline: 0.8,
	parts: [
		{
			part: "ball",
			of: "stone",
			shade: 3.4,
			texture: { layout: { kind: "plain" }, specks: 0.2, grain: [3, 3, 1.4] },
			at: [0.5, 9],
			size: [27, 20],
		},
		{ part: "ball", of: "sand", shade: 6, at: [1, 9], size: [22, 15], faces: [0, 0] },
		{ part: "ball", of: "cloth", shade: 5, at: [1, 9], size: [19, 13], faces: [0, 0] },
		{
			part: "ball",
			of: "cloth",
			shade: 3,
			texture: {
				layout: { kind: "cells", size: [3, 3], jitter: 1 },
				joint: 1.6,
				relief: 1,
				vary: 1.6,
			},
			at: [1, 9],
			size: [16, 10],
		},
		{ part: "ball", of: "cloth", shade: 0.6, at: [1, 9], size: [8, 4] },
		{ part: "pixels", at: [4, 11], of: "sky", rows: [".7.", "777", ".7."] },
	],
};
