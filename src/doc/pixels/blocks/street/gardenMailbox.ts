import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GARDEN_MAILBOX: IBlockRecipe = {
	id: "garden-mailbox",
	name: "Letterbox on a post",
	tags: "mail post letter flag garden",
	outline: 0.8,
	parts: [
		{ part: "tube", texture: "bark", of: "wood", shade: 3.6, size: [3, 13] },
		{ part: "box", of: "metal", shade: 4.6, at: [0, 12], size: [16, 7] },
		{ part: "ball", of: "metal", shade: 4.6, at: [0, 18], size: [16, 6], keeps: "top" },
		{ part: "ball", of: "metal", shade: 2.4, at: [-6, 16], size: [6, 9] },
		{ part: "bar", of: "bloom", shade: 4, from: [5, 16], to: [5, 24], thick: 1 },
		{ part: "box", of: "bloom", shade: 4, at: [6.5, 22], size: [4, 3], isFlat: true },
		{ part: "box", of: "stone", shade: 7, at: [-7, 15], size: [3, 4], isFlat: true },
	],
};
