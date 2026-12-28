import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PEAR: IBlockRecipe = {
	id: "pear",
	name: "Pear",
	tags: "fruit green",
	outline: 1.3,
	parts: [
		{ part: "ball", of: "leaf", shade: 4.8, at: [0, 11], size: [8, 9] },
		{ part: "ball", of: "leaf", shade: 4.8, at: [0, 5], size: [12, 10] },
		{ part: "pixels", at: [1, 8], of: "leaf", rows: ["4566", "3456", "3455"] },
		{ part: "pixels", at: [0, 15], rows: ["..w", ".w.", ".w."], key: { w: ["wood", 4] } },
	],
};
