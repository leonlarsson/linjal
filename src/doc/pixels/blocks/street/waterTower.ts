import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WATER_TOWER: IBlockRecipe = {
	id: "water-tower",
	name: "Water tower",
	tags: "tank roof city wood",
	outline: 0.5,
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 2.6,
			from: [-9, 22],
			to: [-13, 0],
			thick: 2,
			isMirrored: true,
		},
		{
			part: "bar",
			of: "wood",
			shade: 2.4,
			from: [-4, 22],
			to: [-5, 0],
			thick: 2,
			isMirrored: true,
		},
		{ part: "bar", of: "metal", shade: 2.4, from: [-12, 3], to: [10, 19], isMirrored: true },
		{ part: "box", of: "wood", shade: 3, at: [0, 20], size: [28, 3] },
		{ part: "tube", texture: "boards", of: "wood", shade: 4.2, at: [0, 23], size: [25, 23] },
		{
			part: "tube",
			of: "metal",
			shade: 2.6,
			at: [0, 26],
			size: [26, 1],
			repeat: { times: 4, by: [0, 5] },
		},
		{ part: "tube", texture: "shingles", shade: 3.4, at: [0, 45], size: [30, 11], top: 1 },
		{ part: "bar", of: "metal", shade: 4, from: [15, 0], to: [13, 40], thick: 1 },
	],
};
