import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BUNK_BED: IBlockRecipe = {
	id: "bunk-bed",
	name: "Bunk bed",
	tags: "sleep children ladder",
	outline: 0.8,
	picks: { topQuilt: "cloth|leaf", lowQuilt: "bloom|brick" },
	parts: [
		{ part: "box", of: "stone", shade: 5.8, at: [0, 6], size: [34, 3] },
		{ part: "box", of: "stone", shade: 6.8, at: [-11, 8], size: [9, 4], round: 2 },
		{ part: "box", of: "$lowQuilt", shade: 4.4, at: [6, 5], size: [22, 6], round: 2 },
		{ part: "box", of: "wood", shade: 4, at: [0, 3], size: [34, 3] },
		{ part: "box", of: "stone", shade: 5.8, at: [0, 24], size: [34, 3] },
		{ part: "box", of: "stone", shade: 6.8, at: [-11, 26], size: [9, 4], round: 2 },
		{ part: "box", of: "$topQuilt", shade: 4.4, at: [6, 23], size: [22, 6], round: 2 },
		{ part: "box", of: "wood", shade: 4.4, at: [0, 21], size: [34, 3] },
		{ part: "box", of: "wood", shade: 3.6, at: [-18, 0], size: [3, 34], round: 1 },
		{ part: "box", of: "wood", shade: 4.8, at: [18, 0], size: [3, 34], round: 1 },
		{
			part: "box",
			of: "wood",
			shade: 5.4,
			at: [10, 4],
			size: [7, 1],
			repeat: { times: 6, by: [0, 4] },
		},
		{ part: "box", of: "wood", shade: 4.6, at: [7, 0], size: [2, 30] },
		{ part: "box", of: "wood", shade: 5, at: [14, 0], size: [2, 30] },
	],
};
