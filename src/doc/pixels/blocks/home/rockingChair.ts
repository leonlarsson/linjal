import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROCKING_CHAIR: IBlockRecipe = {
	id: "rocking-chair",
	name: "Rocking chair",
	tags: "seat porch grandma",
	outline: 0.9,
	picks: { cushion: "brick|cloth|leaf" },
	parts: [
		{
			part: "ring",
			of: "wood",
			shade: 3.8,
			at: [0, 21],
			size: [44, 42],
			thick: 2,
			from: 243,
			to: 300,
		},
		{ part: "bar", of: "wood", shade: 3.6, from: [-6, 2], to: [-9, 25], thick: 2 },
		{ part: "bar", of: "wood", shade: 4.4, from: [6, 2], to: [6, 14], thick: 2 },
		{ part: "bar", of: "wood", shade: 4.8, from: [-8, 14], to: [8, 14], thick: 2 },
		{ part: "ball", of: "$cushion", shade: 4.4, at: [-5, 15], size: [5, 14] },
		{ part: "box", of: "$cushion", shade: 5, at: [0, 9], size: [12, 3], round: 1 },
		{ part: "box", of: "wood", shade: 4.4, at: [0, 7], size: [14, 2] },
	],
};
