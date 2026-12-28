import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_DOME: IBlockRecipe = {
	id: "roof-dome",
	name: "Dome",
	tags: "roof copper round palace",
	floats: true,
	picks: { tile: "water|light|cloth" },
	parts: [
		{ part: "tube", of: "light", shade: 5, at: [0, 17], size: [2, 8], top: 1 },
		{ part: "ball", of: "light", shade: 5, at: [0, 19], size: [4, 4] },
		{ part: "ball", of: "$tile", shade: 4, at: [0, 3], size: [30, 32], keeps: "top" },
		{ part: "ring", of: "$tile", shade: 2.6, at: [0, 3], size: [14, 31], from: 0, to: 180 },
		{ part: "box", of: "$tile", shade: 2.6, at: [0, 4], size: [2, 14], isFlat: true },
		{ part: "box", of: "stone", shade: 5.4, size: [34, 4] },
	],
};
