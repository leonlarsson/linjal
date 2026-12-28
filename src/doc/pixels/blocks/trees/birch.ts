import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BIRCH: IBlockRecipe = {
	id: "birch",
	name: "Birch",
	tags: "tree white bark",
	sways: 2,
	parts: [
		{
			part: "crown",
			of: "leaf",
			shade: 3.2,
			at: [[-2, 2], 34],
			size: [
				[17, 21],
				[20, 24],
			],
			leaf: 1,
		},
		{ part: "tube", of: "stone", shade: 5.4, size: [4, 34], top: 2, lean: [-2, 2] },
		{
			part: "pixels",
			at: [
				[-1, 1],
				[3, 27],
			],
			of: "metal",
			rows: ["11"],
			repeat: { times: 7, by: [0, 0] },
		},
		{
			part: "crown",
			of: "leaf",
			shade: 4.8,
			at: [
				[-5, 5],
				[36, 39],
			],
			size: [
				[13, 17],
				[13, 16],
			],
			leaf: 1,
		},
		{ part: "crown", of: "leaf", shade: 4.8, at: [[-6, -4], 28], size: [10, 9], leaf: 1 },
		{ part: "crown", of: "leaf", shade: 4.8, at: [[4, 6], 25], size: [10, 8], leaf: 1 },
	],
};
