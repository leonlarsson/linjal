import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOLLOW_LOG: IBlockRecipe = {
	id: "hollow-log",
	name: "Hollow log",
	tags: "fallen trunk moss forest",
	outline: 0.4,
	parts: [
		{
			part: "box",
			of: "wood",
			shade: 3.2,
			texture: {
				layout: { kind: "rows", heights: [3, 2, 3], widths: [[13, 19]], jitter: 1 },
				joint: 1.1,
				relief: 0.4,
				vary: 0.8,
			},
			at: [-1, 0],
			size: [30, 11],
			round: 2,
		},
		{ part: "box", of: "wood", shade: 4.4, at: [-1, 9], size: [28, 2], isFlat: true },
		{ part: "bar", of: "wood", shade: 3.6, from: [-7, 9], to: [-11, 14], thick: 3, thin: 2 },
		{ part: "ball", of: "wood", shade: 5.4, at: [13.5, 5.5], size: [9, 11] },
		{ part: "ball", of: "wood", shade: 0.6, at: [13.5, 5.5], size: [5, 7] },
		{ part: "crown", of: "leaf", shade: 4.4, at: [[-6, 4], 11], size: [13, 5], leaf: 1 },
		{
			part: "pixels",
			at: [-12, 0],
			of: "brick",
			rows: ["..33..", ".3463.", "334633", "..ss..", "..ss.."],
			key: { s: ["sand", 6] },
		},
	],
};
