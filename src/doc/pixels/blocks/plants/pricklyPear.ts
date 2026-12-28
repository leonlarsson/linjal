import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PRICKLY_PEAR: IBlockRecipe = {
	id: "prickly-pear",
	name: "Prickly pear",
	tags: "cactus desert paddle fruit",
	outline: 0.6,
	parts: [
		{
			part: "ball",
			of: "leaf",
			shade: 3.6,
			texture: { layout: { kind: "plain" }, specks: 0.1 },
			at: [0.5, 6],
			size: [11, 13],
		},
		{
			part: "ball",
			of: "leaf",
			shade: 3.4,
			texture: { layout: { kind: "plain" }, specks: 0.1 },
			at: [-6.5, 14],
			size: [9, 11],
		},
		{
			part: "ball",
			of: "leaf",
			shade: 4.2,
			texture: { layout: { kind: "plain" }, specks: 0.1 },
			at: [6.5, 15],
			size: [9, 12],
		},
		{
			part: "ball",
			of: "leaf",
			shade: 4.2,
			texture: { layout: { kind: "plain" }, specks: 0.1 },
			at: [[-3, -1], 21.5],
			size: [8, 10],
		},
		{ part: "pixels", of: "bloom", at: [-9, 19], rows: ["5.4", "343"] },
		{ part: "pixels", of: "bloom", at: [8, 20], rows: ["4.5.", "3434"] },
		{ part: "pixels", of: "bloom", at: [-2, 26], rows: ["5.4", "343"] },
	],
};
