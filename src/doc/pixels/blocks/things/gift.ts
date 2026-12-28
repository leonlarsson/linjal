import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GIFT: IBlockRecipe = {
	id: "gift",
	name: "Gift",
	tags: "present box birthday christmas ribbon",
	outline: 1,
	picks: { paper: "bloom|cloth|leaf", bow: "light|stone" },
	parts: [
		{ part: "box", of: "$paper", shade: 3.8, size: [16, 10] },
		{ part: "box", of: "$paper", shade: 4.8, at: [0, 9], size: [18, 4] },
		{ part: "box", of: "$bow", shade: 5, size: [4, 9] },
		{ part: "box", of: "$bow", shade: 5.8, at: [0, 9], size: [4, 4] },
		{
			part: "pixels",
			at: [0, 13],
			of: "$bow",
			rows: [".555....666.", "55.55..66.66", "555.5555.666", "..55555666.."],
		},
	],
};
