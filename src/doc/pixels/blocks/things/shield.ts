import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SHIELD: IBlockRecipe = {
	id: "shield",
	name: "Shield",
	tags: "knight armor defend cross",
	outline: 1.2,
	picks: { field: "cloth|cloth|brick|leaf" },
	parts: [
		{
			part: "shape",
			of: "metal",
			shade: 5,
			points: [
				[-8, 17],
				[8, 17],
				[8, 8],
				[5, 3],
				[0, 0],
				[-5, 3],
				[-8, 8],
			],
		},
		{
			part: "shape",
			of: "$field",
			shade: 2.8,
			points: [
				[-6, 15],
				[0, 15],
				[0, 2],
				[-4, 4.4],
				[-6, 8],
			],
		},
		{
			part: "shape",
			of: "$field",
			shade: 3.6,
			points: [
				[0, 15],
				[6, 15],
				[6, 8],
				[4, 4.4],
				[0, 2],
			],
		},
		{ part: "box", of: "light", shade: 5, at: [0, 2], size: [2, 13], isFlat: true },
		{ part: "box", of: "light", shade: 5, at: [0, 9], size: [12, 2], isFlat: true },
		{ part: "pixels", at: [0, 8], of: "light", rows: [".66.", "6776", "5776", ".55."] },
	],
};
