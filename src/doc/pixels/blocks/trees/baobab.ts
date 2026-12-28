import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BAOBAB: IBlockRecipe = {
	id: "baobab",
	name: "Baobab",
	tags: "savanna africa fat ancient",
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 3.6,
			from: [4, 19],
			to: [16, 35],
			thick: 8,
			thin: 2,
			sag: 1,
			isMirrored: true,
		},
		{
			part: "bar",
			of: "wood",
			shade: 3.6,
			from: [2, 24],
			to: [5, 39],
			thick: 6,
			thin: 2,
			isMirrored: true,
		},
		{ part: "tube", of: "wood", shade: 3, size: [23, 3], top: 18 },
		{
			part: "tube",
			of: "wood",
			shade: 3.8,
			texture: { layout: { kind: "plain" }, grain: [2, 14, 1.4] },
			size: [18, 27],
			top: 7,
			bulge: 4,
		},
		{ part: "crown", of: "leaf", at: [-16, 36], size: [16, 7], leaf: 1 },
		{ part: "crown", of: "leaf", at: [16, 37], size: [17, 7], leaf: 1 },
		{ part: "crown", of: "leaf", at: [[-6, -4], 41], size: [16, 8], leaf: 1 },
		{ part: "crown", of: "leaf", shade: 4.4, at: [[5, 7], 43], size: [16, 8], leaf: 1 },
	],
};
