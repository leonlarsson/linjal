import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DRUMSTICK: IBlockRecipe = {
	id: "drumstick",
	name: "Meat on a bone",
	tags: "ham chicken leg roast",
	outline: 1.2,
	parts: [
		{ part: "bar", of: "sand", shade: 6, from: [2, 7], to: [7, 12], thick: 3 },
		{ part: "ball", of: "sand", shade: 5.8, at: [7, 14], size: [4, 4] },
		{ part: "ball", of: "sand", shade: 5.8, at: [9, 12], size: [4, 4] },
		{ part: "ball", of: "brick", shade: 2.6, at: [-2, 5.5], size: [13, 11] },
		{ part: "ball", of: "brick", shade: 2.6, at: [1, 7], size: [8, 7] },
		{ part: "pixels", at: [0, 7], of: "brick", rows: [".66", "..6"] },
	],
};
