import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROW_OF_BOOKS: IBlockRecipe = {
	id: "row-of-books",
	name: "Standing books",
	tags: "read library",
	outline: 0,
	parts: [
		{
			part: "box",
			of: "brick|cloth|leaf|light|bloom|water",
			shade: [3, 4.6],
			at: [-9, 0],
			size: [3, [6, 10]],
			repeat: { times: 7, by: [3, 0] },
		},
		{ part: "pixels", at: [0, 2], of: "light", rows: ["6.....6.....6.....6."] },
	],
};
