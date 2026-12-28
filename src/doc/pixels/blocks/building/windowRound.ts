import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_ROUND: IBlockRecipe = {
	id: "window-round",
	name: "Round window",
	tags: "porthole attic circle",
	floats: true,
	parts: [
		{ part: "ball", of: "water", shade: 2.2, at: [0, 7], size: [12, 12] },
		{ part: "bar", of: "water", shade: 5, from: [-3, 5], to: [3, 11], thick: 2 },
		{ part: "box", of: "wood", shade: 4, at: [0, 1], size: [2, 12], isFlat: true },
		{ part: "box", of: "wood", shade: 4, at: [0, 6], size: [12, 2], isFlat: true },
		{ part: "ring", of: "wood", shade: 4.4, at: [0, 7], size: [14, 14], thick: 2 },
	],
};
