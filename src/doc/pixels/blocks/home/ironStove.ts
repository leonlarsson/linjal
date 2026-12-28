import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const IRON_STOVE: IBlockRecipe = {
	id: "iron-stove",
	name: "Iron stove",
	tags: "wood burner heat cast iron",
	outline: 0.7,
	lamp: { at: [0, 8], reach: 30 },
	parts: [
		{ part: "tube", of: "metal", shade: 2.4, at: [4, 20], size: [4, 18] },
		{ part: "box", of: "metal", shade: 3, at: [4, 28], size: [6, 2] },
		{ part: "box", of: "metal", shade: 2, at: [-7, 0], size: [2, 4], isMirrored: true },
		{ part: "tube", of: "metal", shade: 2.2, at: [0, 3], size: [16, 16], bulge: 1 },
		{ part: "box", of: "metal", shade: 3.6, at: [0, 18], size: [20, 3], round: 1 },
		{ part: "box", of: "metal", shade: 3.2, at: [0, 6], size: [12, 9], round: 1 },
		{
			part: "box",
			of: "light",
			shade: 2.6,
			at: [0, 7],
			size: [8, 7],
			glows: true,
			isFlat: true,
		},
		{ part: "flame", at: [0, 7], size: [6, 5] },
		{
			part: "box",
			of: "metal",
			shade: 1.4,
			at: [-1, 7],
			size: [1, 7],
			repeat: { times: 2, by: [3, 0] },
		},
	],
};
