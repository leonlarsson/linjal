import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BONE_PILE: IBlockRecipe = {
	id: "bone-pile",
	name: "Heap of bones",
	tags: "skeleton dead dungeon remains skull",
	outline: 0.8,
	parts: [
		{ part: "puff", of: "stone", shade: 2.6, size: [30, 5] },
		{ part: "bar", of: "stone", shade: 5, from: [-16, 3], to: [2, 12], thick: 2 },
		{ part: "ball", of: "stone", shade: 5, at: [-16, 3], size: [4, 4] },
		{ part: "ball", of: "stone", shade: 5, at: [2, 13], size: [4, 4] },
		{ part: "bar", of: "stone", shade: 5.4, from: [16, 3], to: [-1, 10], thick: 2 },
		{ part: "ball", of: "stone", shade: 5.4, at: [16, 3], size: [4, 4] },
		{ part: "block", block: "bone-skull", at: [-4, 6] },
		{ part: "block", block: "bone-skull", at: [9, 0], isFlipped: true },
		{ part: "bar", of: "stone", shade: 6, from: [-13, 2], to: [3, 2], thick: 2 },
		{ part: "ball", of: "stone", shade: 6, at: [-13, 2], size: [4, 4] },
		{ part: "ball", of: "stone", shade: 6, at: [3, 2], size: [4, 4] },
	],
};
