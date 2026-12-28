import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HANGING_CAGE: IBlockRecipe = {
	id: "hanging-cage",
	name: "Hanging cage",
	tags: "prison gibbet skeleton dungeon bird",
	floats: true,
	outline: 0.3,
	swings: 2,
	parts: [
		{
			part: "pixels",
			of: "metal",
			at: [0, 29],
			rows: [".4.", "4.3", ".3.", ".4.", "4.3", ".3.", ".4.", "4.3", ".3.", ".4.", "4.3", ".3."],
		},
		{ part: "ring", of: "metal", shade: 2, at: [0, 20], size: [16, 18], from: 0, to: 180 },
		{ part: "block", block: "bone-skull", at: [1, 2] },
		{
			part: "ring",
			of: "metal",
			shade: 3.6,
			at: [0, 20],
			size: [20, 20],
			thick: 2,
			from: 0,
			to: 180,
		},
		{ part: "ring", of: "metal", shade: 3, at: [0, 20], size: [8, 20], from: 0, to: 180 },
		{ part: "tube", of: "metal", shade: 3.4, at: [-9, 2], size: [2, 18], isMirrored: true },
		{ part: "tube", of: "metal", shade: 3, at: [-3.5, 2], size: [1, 18], isMirrored: true },
		{ part: "box", of: "metal", shade: 4.4, at: [0, 19], size: [22, 2] },
		{ part: "tube", of: "metal", shade: 3.4, size: [18, 3], top: 22 },
	],
};
