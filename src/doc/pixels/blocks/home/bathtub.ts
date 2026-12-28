import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BATHTUB: IBlockRecipe = {
	id: "bathtub",
	name: "Bathtub",
	tags: "bath foam bubbles wash",
	outline: 0.8,
	parts: [
		{
			part: "ring",
			of: "metal",
			shade: 4.6,
			at: [14, 18],
			size: [7, 7],
			thick: 2,
			from: 0,
			to: 180,
		},
		{ part: "box", of: "metal", shade: 4.6, at: [16, 10], size: [2, 9] },
		{ part: "puff", of: "sky", shade: 5.6, at: [-2, 11], size: [26, 7] },
		{ part: "ball", of: "light", shade: 3, at: [-10, 2], size: [5, 5], isMirrored: true },
		{ part: "tube", of: "stone", shade: 6, at: [0, 2], size: [26, 10], top: 34, bulge: 1.4 },
		{ part: "box", of: "stone", shade: 6.4, at: [0, 11], size: [38, 3], round: 1.5 },
		{ part: "pixels", at: [6, 14], of: "light", rows: [".44..", "3445.", ".4444", ".444."] },
	],
};
