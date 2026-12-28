import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINE_BOTTLE: IBlockRecipe = {
	id: "wine-bottle",
	name: "Bottle of wine",
	tags: "drink glass cork",
	outline: 1.1,
	picks: { glass: "leaf|brick|pine" },
	parts: [
		{ part: "tube", of: "$glass", shade: 2.2, size: [9, 13] },
		{ part: "tube", of: "$glass", shade: 2.2, at: [0, 13], size: [9, 3], top: 4 },
		{ part: "tube", of: "$glass", shade: 2.2, at: [0, 16], size: [4, 5] },
		{ part: "tube", of: "brick", shade: 3, at: [0, 19], size: [4, 3] },
		{ part: "tube", of: "sand", shade: 5, at: [0, 4], size: [9, 6] },
		{ part: "pixels", at: [0, 6], of: "brick", rows: ["3333", ".33."] },
	],
};
