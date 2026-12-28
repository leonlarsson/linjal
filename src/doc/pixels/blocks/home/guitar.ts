import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GUITAR: IBlockRecipe = {
	id: "guitar",
	name: "Guitar",
	tags: "music strings acoustic",
	outline: 0.9,
	parts: [
		{ part: "box", of: "wood", shade: 3.8, at: [0, 29], size: [6, 7], round: 1 },
		{ part: "pixels", at: [0, 30], of: "metal", rows: ["5......5", "", "", "5......5"] },
		{ part: "ball", of: "light", shade: 2.2, at: [0, 16], size: [14, 11] },
		{ part: "ball", of: "light", shade: 2.2, at: [0, 7], size: [20, 14] },
		{ part: "ball", of: "wood", shade: 0.6, at: [0, 12], size: [7, 7] },
		{ part: "box", of: "wood", shade: 1.6, at: [0, 4], size: [10, 2] },
		{ part: "box", of: "wood", shade: 2.2, at: [0, 14], size: [4, 16], isFlat: true },
		{ part: "box", of: "sand", shade: 6, at: [0, 5], size: [2, 25], isFlat: true },
		{
			part: "box",
			of: "wood",
			shade: 2.4,
			at: [0, 16],
			size: [4, 1],
			isFlat: true,
			repeat: { times: 5, by: [0, 3] },
		},
	],
};
