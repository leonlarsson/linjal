import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GRAMOPHONE: IBlockRecipe = {
	id: "gramophone",
	name: "Gramophone",
	tags: "music record player horn",
	outline: 0.9,
	parts: [
		{ part: "bar", of: "light", shade: 3.4, from: [8, 9], to: [6, 17], thick: 2 },
		{ part: "bar", of: "light", shade: 3.8, from: [7, 16], to: [-4, 22], thick: 3, thin: 14 },
		{ part: "ball", of: "light", shade: 5.4, at: [-6, 23], size: [10, 18] },
		{ part: "ball", of: "light", shade: 2, at: [-6, 23], size: [6, 13] },
		{ part: "box", of: "wood", shade: 4.2, size: [24, 8], round: 1 },
		{ part: "box", of: "wood", shade: 3.2, at: [0, 2], size: [18, 4] },
		{ part: "ball", of: "metal", shade: 1.4, at: [-1, 9], size: [18, 4] },
		{ part: "ball", of: "brick", shade: 4, at: [-1, 9], size: [6, 2] },
		{ part: "pixels", at: [14, 2], of: "metal", rows: ["..55", "555.", "...."] },
	],
};
