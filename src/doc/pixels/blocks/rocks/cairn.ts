import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAIRN: IBlockRecipe = {
	id: "cairn",
	name: "Cairn",
	tags: "stacked stones zen balance trail",
	outline: 0.5,
	parts: [
		{ part: "ball", of: "stone", shade: 3.6, at: [0, 4], size: [19, 8] },
		{ part: "ball", of: "sand", shade: 3.8, at: [[-1, 1], 10], size: [15, 7] },
		{ part: "ball", of: "stone", shade: 4.6, at: [[-1, 2], 15.5], size: [12, 6] },
		{ part: "ball", of: "stone", shade: 3.4, at: [[-1, 1], 20], size: [8, 5] },
		{ part: "ball", of: "sand", shade: 5, at: [[-1, 1], 23.5], size: [5, 4] },
	],
};
