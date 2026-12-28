import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BENCH: IBlockRecipe = {
	id: "bench",
	name: "Bench",
	tags: "seat long wooden",
	outline: 0.9,
	parts: [
		{ part: "box", of: "wood", shade: 4.6, at: [0, 12], size: [30, 3] },
		{ part: "box", of: "wood", shade: 4.2, at: [0, 8], size: [30, 3] },
		{ part: "box", of: "wood", shade: 3.4, at: [-12, 0], size: [3, 16], isMirrored: true },
		{ part: "box", of: "wood", shade: 5.2, at: [0, 5], size: [32, 3] },
		{ part: "box", of: "wood", shade: 3.6, at: [0, 4], size: [32, 1] },
		{ part: "box", of: "wood", shade: 4, at: [-14, 0], size: [3, 4], isMirrored: true },
	],
};
