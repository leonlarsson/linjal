import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STOOL: IBlockRecipe = {
	id: "stool",
	name: "Stool",
	tags: "seat milking bar",
	outline: 0.9,
	parts: [
		{ part: "bar", of: "wood", shade: 3, from: [0, 0], to: [0, 8], thick: 2 },
		{ part: "bar", of: "wood", shade: 3.8, from: [-5, 0], to: [-3, 8], thick: 2 },
		{ part: "bar", of: "wood", shade: 4.2, from: [5, 0], to: [3, 8], thick: 2 },
		{ part: "box", of: "wood", shade: 3.4, at: [0, 3], size: [8, 1] },
		{ part: "ball", of: "wood", shade: 3.6, at: [0, 8], size: [14, 5] },
		{ part: "ball", of: "wood", shade: 5, at: [0, 9], size: [14, 4] },
	],
};
