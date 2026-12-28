import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const OLIVE_TREE: IBlockRecipe = {
	id: "olive-tree",
	name: "Olive tree",
	tags: "mediterranean gnarled old silver",
	sways: 1,
	parts: [
		{ part: "crown", of: "pine", shade: 3.6, at: [0, 23], size: [28, 13], leaf: 1 },
		{
			part: "tube",
			of: "wood",
			shade: 3,
			texture: "bark",
			at: [-2, 0],
			size: [7, 12],
			top: 4,
			lean: -5,
		},
		{
			part: "bar",
			of: "wood",
			shade: 3.4,
			from: [1, 1],
			to: [8, 19],
			thick: 5,
			thin: 2,
			sag: 3,
		},
		{ part: "bar", of: "wood", shade: 3.2, from: [-6, 10], to: [-9, 20], thick: 4, thin: 2 },
		{ part: "crown", of: "pine", shade: 5.4, at: [-9, 24], size: [16, 13], leaf: 1 },
		{ part: "crown", of: "pine", shade: 5.4, at: [9, 23], size: [17, 12], leaf: 1 },
		{
			part: "crown",
			of: "pine",
			shade: 5.6,
			at: [[-2, 2], 29],
			size: [18, 11],
			leaf: 1,
			fruit: { of: "cloth", count: 5, shade: 1 },
		},
	],
};
