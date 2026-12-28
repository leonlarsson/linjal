import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAULDRON: IBlockRecipe = {
	id: "cauldron",
	name: "Cauldron",
	tags: "witch potion brew pot bubbling magic halloween",
	outline: 0.6,
	lamp: { at: [0, 18], reach: 28 },
	picks: { brew: "leaf|bloom|cloth" },
	parts: [
		{ part: "bar", of: "wood", shade: 3, from: [-9, 1], to: [8, 2], thick: 3 },
		{
			part: "bar",
			of: "metal",
			shade: 1.4,
			from: [-7, 6],
			to: [-9, 0],
			thick: 2,
			isMirrored: true,
		},
		{ part: "ball", of: "$brew", shade: 6, glows: true, at: [0, 20], size: [18, 7] },
		{ part: "ball", of: "$brew", shade: 7, glows: true, at: [-4, 23], size: [5, 5] },
		{ part: "ball", of: "$brew", shade: 5, glows: true, at: [4, 22], size: [4, 4] },
		{ part: "ball", of: "$brew", shade: 6, glows: true, at: [[-3, 5], 28], size: [3, 3] },
		{ part: "ball", of: "metal", shade: 2, at: [0, 12], size: [24, 19] },
		{ part: "tube", of: "metal", shade: 3, at: [0, 17], size: [20, 3], top: 22 },
		{ part: "ring", of: "metal", shade: 3, at: [-12, 14], size: [5, 6], isMirrored: true },
		{
			part: "box",
			of: "$brew",
			shade: 6,
			glows: true,
			at: [5, 14],
			size: [2, 5],
			isFlat: true,
		},
		{ part: "flame", at: [0, 1], size: [15, 6] },
	],
};
