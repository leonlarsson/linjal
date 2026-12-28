import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PAINT_PALETTE: IBlockRecipe = {
	id: "paint-palette",
	name: "Paint palette",
	tags: "art brush colors artist",
	outline: 1,
	parts: [
		{ part: "ball", of: "wood", shade: 5, at: [0, 7.5], size: [23, 15] },
		{ part: "ball", of: "brick", at: [-7, 6], size: [5, 4] },
		{ part: "ball", of: "light", at: [-4, 11], size: [5, 4] },
		{ part: "ball", of: "leaf", at: [2, 12], size: [5, 4] },
		{ part: "ball", of: "cloth", at: [7, 9], size: [5, 4] },
		{ part: "ball", of: "wood", shade: 1.4, at: [-1, 3.5], size: [5, 3] },
		{ part: "bar", of: "sand", shade: 5.6, from: [3, 5], to: [9, 16], thick: 1.6 },
		{ part: "bar", of: "bloom", shade: 4.4, from: [9, 16], to: [11, 20], thick: 3, thin: 1 },
	],
};
