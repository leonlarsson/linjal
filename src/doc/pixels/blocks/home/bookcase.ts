import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BOOKCASE: IBlockRecipe = {
	id: "bookcase",
	name: "Bookcase",
	tags: "books shelf library read",
	outline: 0.8,
	parts: [
		{ part: "box", of: "wood", shade: 1.4, size: [26, 40], isFlat: true },
		{ part: "block", block: "row-of-books", at: [0, 4], repeat: { times: 3, by: [0, 12] } },
		{
			part: "box",
			of: "wood",
			shade: 4.8,
			at: [0, 2],
			size: [26, 2],
			repeat: { times: 4, by: [0, 12] },
		},
		{ part: "box", of: "wood", shade: 4.2, at: [-12, 0], size: [3, 40] },
		{ part: "box", of: "wood", shade: 4.8, at: [12, 0], size: [3, 40] },
		{ part: "box", of: "wood", shade: 5, at: [0, 39], size: [30, 3], round: 1 },
		{ part: "box", of: "wood", shade: 3.8, size: [28, 2] },
	],
};
