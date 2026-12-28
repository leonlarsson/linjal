import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOMBSTONE: IBlockRecipe = {
	id: "tombstone",
	name: "Tombstone",
	tags: "grave headstone cemetery rip dead halloween",
	outline: 0.8,
	parts: [
		{ part: "box", of: "stone", shade: 4.2, texture: "granite", at: [0, 0], size: [16, 14] },
		{
			part: "ball",
			of: "stone",
			shade: 4.4,
			texture: "granite",
			at: [0, 14],
			size: [16, 14],
			keeps: "top",
		},
		{
			part: "pixels",
			of: "stone",
			at: [0, 9],
			shade: 3,
			rows: ["333.3.333", "3.3.3.3.3", "33..3.333", "3.3.3.3..", "3.3.3.3.."],
		},
		{ part: "box", of: "stone", shade: 2.4, at: [0, 5], size: [8, 1], isFlat: true },
		{ part: "crown", of: "leaf", leaf: 1, at: [-8, 8], size: [5, [9, 13]], chance: 0.6 },
		{ part: "ball", of: "earth", shade: 3.6, at: [0, 0], size: [26, 6], keeps: "top" },
		{ part: "fronds", of: "leaf", at: [-7, 1], count: 4, length: 5 },
		{ part: "fronds", of: "leaf", at: [8, 1], count: 3, length: 4 },
	],
};
