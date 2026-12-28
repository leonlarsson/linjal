import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOILET: IBlockRecipe = {
	id: "toilet",
	name: "Toilet",
	tags: "bathroom wc loo",
	outline: 0.9,
	parts: [
		{ part: "box", of: "stone", shade: 5.8, at: [-6, 10], size: [7, 13], round: 1 },
		{ part: "box", of: "stone", shade: 6.6, at: [-6, 22], size: [9, 3], round: 1 },
		{ part: "pixels", at: [-4, 19], of: "light", rows: ["555"] },
		{ part: "tube", of: "stone", shade: 5.4, at: [-1, 0], size: [12, 7], top: 8 },
		{ part: "ball", of: "stone", shade: 6, at: [2, 11], size: [18, 15], keeps: "bottom" },
		{ part: "box", of: "stone", shade: 5, at: [2, 10], size: [18, 1], isFlat: true },
		{ part: "box", of: "wood", shade: 4.8, at: [2, 11], size: [18, 2], round: 1 },
	],
};
