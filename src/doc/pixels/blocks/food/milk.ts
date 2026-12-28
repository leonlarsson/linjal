import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MILK: IBlockRecipe = {
	id: "milk",
	name: "Milk",
	tags: "bottle drink dairy",
	outline: 1,
	parts: [
		{ part: "tube", of: "stone", shade: 6.2, size: [9, 12] },
		{ part: "tube", of: "stone", shade: 6.2, at: [0, 12], size: [9, 4], top: 5 },
		{ part: "tube", of: "sky", shade: 4.8, at: [0, 16], size: [5, 2] },
		{ part: "tube", of: "cloth", shade: 4, at: [0, 18], size: [6, 2] },
		{ part: "pixels", at: [0, 4], of: "cloth", rows: [".444.", "44444", "44444", ".444."] },
	],
};
