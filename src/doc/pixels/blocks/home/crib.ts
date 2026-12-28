import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CRIB: IBlockRecipe = {
	id: "crib",
	name: "Crib",
	tags: "baby bed cot nursery",
	outline: 0.7,
	parts: [
		{ part: "box", of: "stone", shade: 6.4, at: [0, 5], size: [22, 4] },
		{ part: "box", of: "bloom|cloth|light", shade: 5, at: [4, 5], size: [14, 7], round: 2 },
		{ part: "box", of: "stone", shade: 7, at: [-7, 8], size: [7, 4], round: 1 },
		{
			part: "box",
			of: "wood",
			shade: 5,
			at: [-9, 4],
			size: [1, 12],
			repeat: { times: 7, by: [3, 0] },
		},
		{ part: "box", of: "wood", shade: 4.6, at: [0, 3], size: [24, 3] },
		{ part: "box", of: "wood", shade: 5.4, at: [0, 15], size: [24, 2] },
		{ part: "box", of: "wood", shade: 4.2, at: [-12, 0], size: [2, 19], isMirrored: true },
		{ part: "ball", of: "wood", shade: 5, at: [-12, 19], size: [4, 4], isMirrored: true },
	],
};
