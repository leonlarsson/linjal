import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TEDDY_BEAR: IBlockRecipe = {
	id: "teddy-bear",
	name: "Teddy bear",
	tags: "toy plush cuddly",
	outline: 0.9,
	parts: [
		{ part: "ball", of: "wood", shade: 4.2, at: [-4, 2], size: [7, 6] },
		{ part: "ball", of: "wood", shade: 4.6, at: [4, 2], size: [7, 6] },
		{ part: "ball", of: "wood", shade: 3.8, at: [-6, 7], size: [5, 6] },
		{ part: "ball", of: "wood", shade: 4.6, at: [6, 7], size: [5, 6] },
		{ part: "ball", of: "wood", shade: 4.2, at: [0, 5.5], size: [12, 11] },
		{ part: "ball", of: "sand", shade: 5, at: [0, 5], size: [6, 6] },
		{ part: "ball", of: "wood", shade: 4.2, at: [-5, 19], size: [6, 6], isMirrored: true },
		{ part: "ball", of: "wood", shade: 4.6, at: [0, 14.5], size: [14, 11] },
		{ part: "ball", of: "sand", shade: 5.6, at: [0, 13], size: [6, 5] },
		{
			part: "pixels",
			at: [0, 12],
			of: "metal",
			rows: ["0......0", "........", "...00...", "...00..."],
		},
		{ part: "pixels", at: [0, 8], of: "brick", rows: ["44.44", "44344", "44.44"] },
	],
};
