import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WATERING_CAN: IBlockRecipe = {
	id: "watering-can",
	name: "Watering can",
	tags: "garden plants water",
	outline: 1,
	picks: { tin: "metal|leaf|brick" },
	parts: [
		{ part: "ring", of: "$tin", shade: 3.8, at: [-6, 8], size: [10, 12], thick: 1.6 },
		{ part: "bar", of: "$tin", shade: 4.4, from: [4, 3], to: [12, 12], thick: 3, thin: 2 },
		{ part: "bar", of: "$tin", shade: 5.2, from: [10, 14], to: [14, 10], thick: 2.6 },
		{ part: "tube", of: "$tin", shade: 4.2, size: [12, 11], top: 10 },
		{ part: "tube", of: "$tin", shade: 5, at: [0, 5], size: [12, 1] },
		{ part: "ball", of: "$tin", shade: 2, at: [0, 11], size: [10, 3] },
	],
};
