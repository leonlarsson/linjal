import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POWER_POLE: IBlockRecipe = {
	id: "power-pole",
	name: "Power pole",
	tags: "electric telephone utility wires post",
	parts: [
		{ part: "tube", of: "wood", shade: 3, texture: "bark", size: [3, 56], top: 2 },
		{ part: "box", of: "wood", shade: 3.6, at: [0, 48], size: [28, 2] },
		{ part: "box", of: "wood", shade: 3.6, at: [0, 41], size: [20, 2] },
		{ part: "bar", of: "wood", shade: 2.4, from: [1, 41], to: [8, 48], isMirrored: true },
		{ part: "tube", of: "water", shade: 5, at: [-12, 50], size: [2, 3], isMirrored: true },
		{ part: "tube", of: "water", shade: 5, at: [-6, 50], size: [2, 3], isMirrored: true },
		{ part: "tube", of: "water", shade: 5, at: [-9, 43], size: [2, 3], isMirrored: true },
		{ part: "tube", of: "metal", shade: 4, at: [4, 29], size: [6, 9] },
	],
};
