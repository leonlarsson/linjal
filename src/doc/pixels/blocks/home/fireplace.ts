import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FIREPLACE: IBlockRecipe = {
	id: "fireplace",
	name: "Fireplace",
	tags: "hearth fire mantel cozy",
	outline: 0.7,
	lamp: { at: [0, 8], reach: 50 },
	picks: { wall: "brick|stone-blocks|cobbles" },
	parts: [
		{ part: "box", texture: "$wall", at: [0, 27], size: [22, 15] },
		{ part: "box", texture: "$wall", size: [34, 26] },
		{ part: "box", of: "metal", shade: 0.4, at: [0, 2], size: [18, 11], isFlat: true },
		{ part: "ball", of: "metal", shade: 0.4, at: [0, 13], size: [18, 10], keeps: "top" },
		{ part: "bar", of: "wood", shade: 3, from: [-6, 4], to: [5, 4], thick: 3 },
		{ part: "bar", of: "wood", shade: 3.6, from: [-4, 6], to: [6, 5], thick: 2 },
		{ part: "flame", at: [0, 5], size: [11, 11] },
		{ part: "box", of: "stone", shade: 5, size: [38, 2] },
		{ part: "box", of: "wood", shade: 4.8, at: [0, 25], size: [38, 3] },
		{ part: "block", block: "candle", at: [-13, 28], scale: 0.7 },
		{ part: "block", block: "mantel-clock", at: [10, 28] },
	],
};
