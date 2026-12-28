import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHERRIES: IBlockRecipe = {
	id: "cherries",
	name: "Cherries",
	tags: "fruit cherry red",
	outline: 1.3,
	parts: [
		{ part: "bar", of: "leaf", shade: 5, from: [-3, 7], to: [2, 14] },
		{ part: "bar", of: "leaf", shade: 5, from: [5, 6], to: [2, 14] },
		{ part: "ball", of: "bloom", shade: 3.6, at: [-3.5, 4.5], size: [7, 7] },
		{ part: "ball", of: "bloom", shade: 3.6, at: [4.5, 3.5], size: [7, 7] },
		{ part: "pixels", at: [-2, 5], of: "sky", rows: ["6"] },
		{ part: "pixels", at: [6, 4], of: "sky", rows: ["6"] },
		{ part: "pixels", at: [5, 12], of: "leaf", rows: [".555.", "44566", ".444."] },
	],
};
