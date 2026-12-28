import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOPIARY_SPIRAL: IBlockRecipe = {
	id: "topiary-spiral",
	name: "Topiary spiral",
	tags: "clipped garden pot formal cone",
	outline: 0.4,
	parts: [
		{ part: "tube", of: "leaf", shade: 1.6, at: [0, 7], size: [16, 32], top: 1 },
		{ part: "bar", of: "leaf", shade: 4.2, from: [-7, 9], to: [8, 14], thick: 4 },
		{ part: "bar", of: "leaf", shade: 4.2, from: [-6, 16], to: [7, 21], thick: 4 },
		{ part: "bar", of: "leaf", shade: 4.4, from: [-4, 23], to: [5, 28], thick: 4 },
		{ part: "bar", of: "leaf", shade: 4.6, from: [-2, 30], to: [2, 35], thick: 3 },
		{ part: "tube", of: "stone", shade: 4.8, size: [8, 7], top: 11 },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 6], size: [13, 2] },
	],
};
