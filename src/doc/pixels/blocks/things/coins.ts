import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COINS: IBlockRecipe = {
	id: "coins",
	name: "Stack of coins",
	tags: "money gold treasure rich",
	outline: 1,
	parts: [
		{
			part: "tube",
			of: "light",
			shade: 3.6,
			at: [-4, 0],
			size: [10, 11],
			texture: { layout: { kind: "rows", heights: [2], widths: [99] }, joint: 1.6 },
		},
		{ part: "ball", of: "light", shade: 6, at: [-4, 11], size: [10, 4] },
		{
			part: "tube",
			of: "light",
			shade: 3.6,
			at: [5, 0],
			size: [10, 5],
			texture: { layout: { kind: "rows", heights: [2], widths: [99] }, joint: 1.6 },
		},
		{ part: "ball", of: "light", shade: 6, at: [5, 5], size: [10, 4] },
	],
};
