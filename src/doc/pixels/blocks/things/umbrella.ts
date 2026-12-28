import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const UMBRELLA: IBlockRecipe = {
	id: "umbrella",
	name: "Umbrella",
	tags: "rain parasol",
	outline: 1,
	picks: { cover: "bloom|cloth|light" },
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [0, 3], to: [0, 20], thick: 1.6 },
		{
			part: "ring",
			of: "wood",
			shade: 4,
			at: [3, 3],
			size: [6, 6],
			thick: 1.5,
			from: 180,
			to: 360,
		},
		{ part: "ball", of: "$cover", shade: 4, at: [0, 11], size: [24, 19], keeps: "top" },
		{ part: "ball", of: "stone", shade: 6, at: [0, 11], size: [10, 18], keeps: "top" },
		{ part: "ball", of: "$cover", shade: 4.4, at: [0, 11], size: [2, 18], keeps: "top" },
		{ part: "pixels", at: [0, 10], of: "$cover", rows: ["333233443244442344554255"] },
		{ part: "box", of: "metal", shade: 5, at: [0, 20], size: [2, 3] },
	],
};
