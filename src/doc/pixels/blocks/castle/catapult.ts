import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CATAPULT: IBlockRecipe = {
	id: "catapult",
	name: "Catapult",
	tags: "siege war medieval onager weapon",
	outline: 0.5,
	parts: [
		{ part: "bar", of: "wood", shade: 3, from: [-1, 7], to: [9, 24], thick: 3 },
		{ part: "bar", of: "wood", shade: 4.6, from: [4, 9], to: [-19, 27], thick: 3, thin: 2 },
		{ part: "ball", of: "wood", shade: 3.6, at: [-20, 28], size: [10, 8], keeps: "bottom" },
		{ part: "rock", of: "stone", at: [-20, 27], size: [8, 7] },
		{ part: "bar", of: "wood", shade: 4.4, from: [18, 7], to: [9, 25], thick: 3 },
		{ part: "bar", of: "wood", shade: 5, from: [6, 25], to: [13, 25], thick: 3 },
		{ part: "bar", of: "sand", shade: 5, from: [-8, 18], to: [-14, 8], thick: 1.4 },
		{
			part: "box",
			of: "wood",
			shade: 4,
			texture: { layout: { kind: "plain" }, grain: [8, 1, 1] },
			at: [0, 5],
			size: [44, 4],
		},
		{ part: "ball", of: "sand", shade: 4.4, at: [4, 9], size: [8, 7] },
		{ part: "ball", of: "wood", shade: 3.6, at: [-15, 5], size: [11, 11], isMirrored: true },
		{ part: "ring", of: "metal", shade: 3.4, at: [-15, 5], size: [11, 11], isMirrored: true },
		{ part: "ball", of: "metal", shade: 3.6, at: [-15, 5], size: [4, 4], isMirrored: true },
	],
};
