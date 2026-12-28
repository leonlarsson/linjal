import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STEPPING_STONES: IBlockRecipe = {
	id: "stepping-stones",
	name: "Stepping stones",
	tags: "path river water garden",
	parts: [
		{ part: "ball", of: "stone", shade: 2.6, at: [-14, 1.5], size: [13, 5] },
		{ part: "ball", of: "stone", shade: 4.8, at: [-14, 2.5], size: [13, 4], faces: [0, -0.3] },
		{ part: "ball", of: "stone", shade: 2.6, at: [1, 2.5], size: [14, 5] },
		{ part: "ball", of: "stone", shade: 4.8, at: [1, 3.5], size: [14, 4], faces: [0, -0.3] },
		{ part: "ball", of: "stone", shade: 2.6, at: [16, 1.5], size: [12, 5] },
		{ part: "ball", of: "stone", shade: 4.8, at: [16, 2.5], size: [12, 4], faces: [0, -0.3] },
	],
};
