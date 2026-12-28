import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MONEY_BAG: IBlockRecipe = {
	id: "money-bag",
	name: "Bag of gold",
	tags: "money pouch loot",
	outline: 1.1,
	parts: [
		{ part: "tube", of: "wood", shade: 4.4, size: [12, 11], top: 5, bulge: 2.6 },
		{ part: "tube", of: "wood", shade: 4.8, at: [0, 11], size: [5, 4], top: 10 },
		{ part: "box", of: "brick", shade: 3.8, at: [0, 11], size: [7, 2] },
		{ part: "ball", of: "light", shade: 4.8, at: [0, 5], size: [8, 8] },
		{ part: "pixels", at: [0, 3], of: "light", rows: [".7", "77", "77", "7."] },
	],
};
