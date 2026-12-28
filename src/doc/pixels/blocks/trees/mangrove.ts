import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MANGROVE: IBlockRecipe = {
	id: "mangrove",
	name: "Mangrove",
	tags: "swamp roots water coast",
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 2.6,
			from: [0, 15],
			to: [[12, 14], 0],
			thick: 2,
			sag: -4,
			isMirrored: true,
		},
		{
			part: "bar",
			of: "wood",
			shade: 3.4,
			from: [0, 13],
			to: [[7, 9], 0],
			thick: 2,
			sag: -3,
			isMirrored: true,
		},
		{
			part: "bar",
			of: "wood",
			shade: 3.8,
			from: [0, 11],
			to: [3, 0],
			thick: 2,
			sag: -1,
			isMirrored: true,
		},
		{ part: "tube", of: "wood", shade: 3.4, at: [0, 10], size: [5, 14], top: 4, lean: [-2, 2] },
		{ part: "crown", of: "leaf", shade: 3.6, at: [0, 28], size: [[34, 38], 17] },
		{ part: "crown", of: "leaf", shade: 4.4, at: [[-6, 6], 32], size: [22, 13] },
	],
};
