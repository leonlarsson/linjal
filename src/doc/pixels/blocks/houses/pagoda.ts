import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PAGODA: IBlockRecipe = {
	id: "pagoda",
	name: "Pagoda",
	tags: "japan china shrine asian tower temple",
	outline: 0.3,
	parts: [
		{ part: "tube", of: "light", shade: 4.4, at: [0, 60], size: [3, 14], top: 1 },
		{
			part: "ball",
			of: "light",
			shade: 5,
			at: [0, 64],
			size: [6, 4],
			repeat: { times: 2, by: [0, 5] },
		},
		{ part: "block", block: "pagoda-floor", at: [0, 48], scale: 0.7 },
		{ part: "block", block: "pagoda-floor", at: [0, 35], scale: 0.8 },
		{ part: "block", block: "pagoda-floor", at: [0, 20], scale: 0.9 },
		{ part: "block", block: "pagoda-floor", at: [0, 2] },
		{ part: "box", texture: "stone-blocks", size: [44, 3] },
	],
};
