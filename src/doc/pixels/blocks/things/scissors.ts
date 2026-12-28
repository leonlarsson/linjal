import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SCISSORS: IBlockRecipe = {
	id: "scissors",
	name: "Scissors",
	tags: "cut craft",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "metal", shade: 4.4, from: [2, 7], to: [-4, 18], thick: 3, thin: 1 },
		{ part: "bar", of: "metal", shade: 5.6, from: [-2, 7], to: [4, 18], thick: 3, thin: 1 },
		{ part: "ring", of: "bloom", shade: 4, at: [-4, 4], size: [8, 8], thick: 2 },
		{ part: "ring", of: "bloom", shade: 4.4, at: [4, 4], size: [8, 8], thick: 2 },
		{ part: "pixels", at: [0, 8], of: "metal", rows: ["22", "22"] },
	],
};
