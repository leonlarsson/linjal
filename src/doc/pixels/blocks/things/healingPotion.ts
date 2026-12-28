import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HEALING_POTION: IBlockRecipe = {
	id: "healing-potion",
	name: "Healing potion",
	tags: "red flask health bottle",
	outline: 1,
	parts: [
		{ part: "tube", of: "sky", shade: 5.4, at: [0, 9], size: [5, 6] },
		{ part: "box", of: "sky", shade: 5.6, at: [0, 13], size: [7, 2] },
		{ part: "tube", of: "wood", shade: 4.4, at: [0, 15], size: [4, 3] },
		{ part: "ball", of: "sky", shade: 5.4, at: [0, 6], size: [14, 12] },
		{ part: "ball", of: "bloom", shade: 3.8, at: [0, 6], size: [12, 10] },
		{ part: "box", of: "bloom", shade: 6, at: [0, 7], size: [11, 1], isFlat: true },
		{ part: "ball", of: "sky", shade: 5.4, at: [0, 8], size: [11, 6], keeps: "top" },
		{ part: "pixels", at: [3, 6], of: "stone", rows: ["7.", "77", ".7"] },
		{ part: "pixels", at: [-2, 4], of: "bloom", rows: ["6..", "..6"] },
	],
};
