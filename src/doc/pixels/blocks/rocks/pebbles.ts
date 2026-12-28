import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PEBBLES: IBlockRecipe = {
	id: "pebbles",
	name: "Pebbles",
	tags: "stones small beach gravel ground",
	outline: 0.7,
	parts: [
		{ part: "ball", of: "stone", shade: [3.4, 5], at: [-9.5, 3], size: [[7, 9], 6] },
		{ part: "ball", of: "sand|stone", shade: [3.6, 5], at: [8.5, 2.5], size: [[8, 10], 5] },
		{ part: "ball", of: "stone|brick", shade: [4, 5], at: [[-2, 0], 2], size: [[6, 8], 4] },
		{ part: "ball", of: "stone", shade: 5.4, at: [[-6, -4], 1], size: [4, 3] },
		{ part: "ball", of: "sand|stone", shade: 5, at: [[3, 5], 1], size: [4, 3] },
	],
};
