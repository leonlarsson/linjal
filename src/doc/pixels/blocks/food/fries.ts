import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FRIES: IBlockRecipe = {
	id: "fries",
	name: "Fries",
	tags: "chips potato fast food",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "light", shade: 4.6, from: [-4, 5], to: [-6, 15], thick: 2 },
		{ part: "bar", of: "light", shade: 5.2, from: [-1, 5], to: [-2, 17], thick: 2 },
		{ part: "bar", of: "light", shade: 4.6, from: [2, 5], to: [2, 15], thick: 2 },
		{ part: "bar", of: "light", shade: 5.2, from: [4, 5], to: [7, 16], thick: 2 },
		{ part: "bar", of: "light", shade: 5.4, from: [0, 5], to: [4, 14], thick: 2 },
		{
			part: "shape",
			of: "brick",
			shade: 3.8,
			points: [
				[-5, 0],
				[-7, 10],
				[-3, 8],
				[3, 8],
				[7, 10],
				[5, 0],
			],
		},
		{ part: "pixels", at: [0, 3], of: "light", rows: [".55.", "5555", ".55."] },
	],
};
