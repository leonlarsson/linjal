import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SNOWY_PINE: IBlockRecipe = {
	id: "snowy-pine",
	name: "Snowy pine",
	tags: "fir winter snow evergreen",
	parts: [
		{ part: "tube", of: "wood", shade: 3, size: [3, 6] },
		{ part: "fir", of: "pine", shade: 3.6, at: [0, 4], size: [22, 15], tiers: 2 },
		{ part: "fir", of: "sky", shade: 6, at: [0, 11], size: [15, 9], tiers: 2 },
		{ part: "fir", of: "pine", shade: 3.6, at: [0, 13], size: [18, 14], tiers: 2 },
		{ part: "fir", of: "sky", shade: 6, at: [0, 20], size: [12, 8], tiers: 2 },
		{ part: "fir", of: "pine", shade: 3.6, at: [0, 22], size: [13, 14], tiers: 2 },
		{ part: "fir", of: "sky", shade: 6, at: [0, 29], size: [8, 9], tiers: 2 },
	],
};
