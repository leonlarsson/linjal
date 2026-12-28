import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BOOK_SHELF: IBlockRecipe = {
	id: "book-shelf",
	name: "Shelf of books",
	tags: "wall read library",
	outline: 0.7,
	parts: [
		{ part: "block", block: "row-of-books", at: [-3, 6] },
		{ part: "block", block: "houseplant", at: [12, 6], scale: 0.5 },
		{ part: "box", of: "wood", shade: 5, at: [0, 4], size: [36, 3] },
		{
			part: "shape",
			of: "wood",
			shade: 3.6,
			points: [
				[-13, 0],
				[-13, 4],
				[-8, 4],
			],
		},
		{
			part: "shape",
			of: "wood",
			shade: 3.8,
			points: [
				[13, 0],
				[13, 4],
				[8, 4],
			],
		},
	],
};
