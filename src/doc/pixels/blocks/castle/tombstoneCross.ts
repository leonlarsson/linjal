import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOMBSTONE_CROSS: IBlockRecipe = {
	id: "tombstone-cross",
	name: "Stone cross",
	tags: "grave cemetery celtic churchyard",
	outline: 0.8,
	parts: [
		{ part: "ring", of: "stone", shade: 3.6, at: [0, 22], size: [16, 16], thick: 2 },
		{ part: "tube", of: "stone", shade: 4.6, at: [0, 5], size: [6, 26], top: 4 },
		{ part: "box", of: "stone", shade: 4.8, at: [0, 20], size: [20, 4] },
		{ part: "ball", of: "stone", shade: 5.6, at: [0, 22], size: [4, 4] },
		{ part: "box", of: "stone", shade: 5, at: [0, 3], size: [12, 3] },
		{ part: "box", of: "stone", shade: 4, size: [16, 3] },
		{ part: "crown", of: "leaf", leaf: 1, at: [-4, 9], size: [6, [8, 14]], chance: 0.6 },
		{ part: "fronds", of: "leaf", at: [-9, 0], count: 4, length: 5, isMirrored: true },
	],
};
