import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LEMON: IBlockRecipe = {
	id: "lemon",
	name: "Lemon",
	tags: "fruit citrus yellow",
	outline: 1.2,
	parts: [
		{ part: "box", of: "light", shade: 4.4, at: [0, 4], size: [18, 3] },
		{ part: "ball", of: "light", shade: 4.6, at: [0, 5.5], size: [14, 11] },
		{ part: "pixels", at: [4, 7], of: "light", rows: ["77", ".7"] },
		{ part: "pixels", at: [-6, 7], of: "leaf", rows: ["..45.", "44556", ".445."] },
	],
};
