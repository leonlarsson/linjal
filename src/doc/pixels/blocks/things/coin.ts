import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COIN: IBlockRecipe = {
	id: "coin",
	name: "Coin",
	tags: "money gold",
	outline: 1.2,
	parts: [
		{ part: "ball", of: "light", shade: 5, at: [0, 7], size: [14, 14] },
		{ part: "ball", of: "light", shade: 3.4, at: [0, 7], size: [10, 10] },
		{
			part: "pixels",
			at: [0, 4],
			of: "light",
			rows: [".66.", "6776", "6776", "6776", "6776", ".66."],
		},
	],
};
