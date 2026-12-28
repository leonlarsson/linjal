import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const AIR_CONDITIONER: IBlockRecipe = {
	id: "air-conditioner",
	name: "Air conditioner",
	tags: "fan wall cooler unit window city",
	outline: 0.7,
	floats: true,
	parts: [
		{ part: "box", of: "metal", shade: 2.4, at: [-8, 0], size: [2, 3], isMirrored: true },
		{ part: "box", of: "stone", shade: 5.6, at: [0, 2], size: [23, 14], round: 1 },
		{ part: "ball", of: "metal", shade: 1.4, at: [-4, 9], size: [11, 11] },
		{ part: "bar", of: "metal", shade: 4, from: [-8, 7], to: [0, 11], thick: 2 },
		{ part: "bar", of: "metal", shade: 4, from: [-6, 13], to: [-2, 5], thick: 2 },
		{ part: "ball", of: "metal", shade: 5, at: [-4, 9], size: [3, 3] },
		{
			part: "bar",
			of: "stone",
			shade: 3,
			from: [5, 5],
			to: [9, 5],
			repeat: { times: 4, by: [0, 2] },
		},
		{ part: "box", of: "leaf", shade: 6, glows: true, at: [9, 13], size: [1, 1] },
	],
};
