import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TOPIARY: IBlockRecipe = {
	id: "topiary",
	name: "Topiary balls",
	tags: "clipped garden pot formal",
	outline: 0.5,
	parts: [
		{ part: "tube", of: "wood", shade: 3.4, at: [0, 6], size: [2, 24] },
		{
			part: "ball",
			of: "leaf",
			texture: { layout: { kind: "plain" }, specks: 0.4 },
			at: [0.5, 15],
			size: [15, 14],
		},
		{
			part: "ball",
			of: "leaf",
			texture: { layout: { kind: "plain" }, specks: 0.4 },
			at: [0.5, 27],
			size: [11, 10],
		},
		{
			part: "ball",
			of: "leaf",
			texture: { layout: { kind: "plain" }, specks: 0.4 },
			at: [0.5, 36],
			size: [7, 7],
		},
		{ part: "tube", of: "stone", shade: 4.8, size: [8, 7], top: 11 },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 6], size: [13, 2] },
	],
};
