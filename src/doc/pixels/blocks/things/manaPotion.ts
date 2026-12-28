import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MANA_POTION: IBlockRecipe = {
	id: "mana-potion",
	name: "Mana potion",
	tags: "blue flask magic bottle",
	outline: 1,
	parts: [
		{ part: "tube", of: "sky", shade: 5.4, size: [14, 11], top: 5 },
		{ part: "tube", of: "sky", shade: 5.4, at: [0, 11], size: [5, 5] },
		{ part: "box", of: "sky", shade: 5.8, at: [0, 14], size: [7, 2] },
		{ part: "tube", of: "wood", shade: 4.4, at: [0, 16], size: [4, 3] },
		{ part: "tube", of: "cloth", shade: 4, at: [0, 1], size: [12, 7], top: 8 },
		{ part: "box", of: "cloth", shade: 6, at: [0, 7], size: [8, 1], isFlat: true },
		{ part: "pixels", at: [0, 2], of: "stone", rows: ["...7.", ".....", "6..77", "....7"] },
	],
};
