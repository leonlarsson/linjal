import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GARDEN_GATE: IBlockRecipe = {
	id: "garden-gate",
	name: "Garden gate",
	tags: "picket fence door white wood",
	parts: [
		{ part: "bar", of: "stone", shade: 5, from: [-7, 3], to: [7, 11], thick: 2 },
		{
			part: "box",
			of: "stone",
			shade: 5,
			at: [0, 2],
			size: [18, 2],
			repeat: { times: 2, by: [0, 9] },
		},
		{ part: "box", of: "stone", shade: 6.3, at: [-6, 1], size: [2, 13], isMirrored: true },
		{ part: "box", of: "stone", shade: 6.3, at: [-3, 1], size: [2, 15], isMirrored: true },
		{ part: "box", of: "stone", shade: 6.3, at: [0, 1], size: [2, 16] },
		{ part: "box", of: "stone", shade: 5.6, at: [-10, 0], size: [4, 18], isMirrored: true },
		{ part: "ball", of: "stone", shade: 6, at: [-10, 20], size: [4, 4], isMirrored: true },
		{ part: "box", of: "metal", shade: 1.6, at: [7, 9], size: [2, 2] },
	],
};
