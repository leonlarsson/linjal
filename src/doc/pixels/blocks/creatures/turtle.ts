import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TURTLE: IBlockRecipe = {
	id: "turtle",
	name: "Turtle",
	tags: "tortoise animal shell slow",
	outline: 0.7,
	picks: { shell: "wood|leaf|brick" },
	parts: [
		{ part: "box", of: "leaf", shade: 3.4, at: [-8, 0], size: [5, 5], round: 1 },
		{ part: "box", of: "leaf", shade: 3.4, at: [6, 0], size: [5, 5], round: 1 },
		{ part: "bar", of: "leaf", shade: 4, from: [-11, 4], to: [-15, 2], thick: 2 },
		{ part: "bar", of: "leaf", shade: 4.6, from: [9, 5], to: [14, 9], thick: 4 },
		{ part: "ball", of: "leaf", shade: 4.8, at: [15, 10], size: [8, 7] },
		{ part: "box", of: "metal", shade: 0, at: [17, 10], size: [1, 2] },
		{
			part: "ball",
			of: "$shell",
			shade: 4,
			at: [0, 4],
			size: [25, 23],
			keeps: "top",
			texture: {
				layout: { kind: "cells", size: [7, 6], jitter: 0.2 },
				joint: 1.8,
				relief: 0.6,
				vary: 0.4,
			},
		},
		{ part: "box", of: "sand", shade: 4.6, at: [0, 3], size: [26, 2], round: 1 },
	],
};
