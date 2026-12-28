import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MUG: IBlockRecipe = {
	id: "mug",
	name: "Mug",
	tags: "cocoa heart cup",
	outline: 1,
	picks: { glaze: "cloth|brick|leaf" },
	parts: [
		{ part: "ring", of: "$glaze", shade: 4, at: [6, 6], size: [8, 8], thick: 2 },
		{ part: "tube", of: "$glaze", shade: 4.2, size: [12, 12] },
		{ part: "ball", of: "sand", shade: 5.6, at: [0, 12], size: [12, 4] },
		{ part: "ball", of: "wood", shade: 2, at: [0, 12], size: [9, 2] },
		{ part: "pixels", at: [0, 3], of: "sky", rows: ["66.66", "66666", ".666.", "..6.."] },
	],
};
