import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const OPEN_BOOK: IBlockRecipe = {
	id: "open-book",
	name: "Open book",
	tags: "read pages story",
	outline: 1,
	parts: [
		{
			part: "shape",
			of: "brick",
			shade: 3.6,
			points: [
				[-11, 1],
				[-11, 11],
				[11, 11],
				[11, 1],
				[1, 0],
				[-1, 0],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 5.4,
			points: [
				[-10, 2],
				[-10, 12],
				[-5, 14],
				[0, 12],
				[0, 1],
				[-5, 3],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 6.4,
			points: [
				[10, 2],
				[10, 12],
				[5, 14],
				[0, 12],
				[0, 1],
				[5, 3],
			],
		},
		{
			part: "pixels",
			at: [0, 4],
			of: "wood",
			rows: [
				".2222......2222..",
				"......2..2......2",
				".2222......2222..",
				"......2..2......2",
				".2222......222...",
				"......2..2.......",
			],
		},
		{ part: "bar", of: "sand", shade: 3, from: [0, 1], to: [0, 12], thick: 1 },
	],
};
