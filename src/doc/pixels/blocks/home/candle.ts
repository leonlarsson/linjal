import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CANDLE: IBlockRecipe = {
	id: "candle",
	name: "Candle",
	tags: "light flame wax",
	outline: 0.8,
	lamp: { at: [0, 13], reach: 28 },
	parts: [
		{ part: "ball", of: "light", shade: 3.4, at: [0, 1.5], size: [10, 3] },
		{ part: "tube", of: "sand", shade: 5.8, at: [0, 2], size: [4, 8] },
		{ part: "pixels", at: [0, 8], of: "sand", rows: ["7666", "6.6."] },
		{ part: "flame", at: [0, 10], size: [4, 7] },
	],
};
