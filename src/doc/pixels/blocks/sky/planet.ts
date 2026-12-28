import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLANET: IBlockRecipe = {
	id: "planet",
	name: "Planet",
	tags: "sky space world globe earth",
	floats: true,
	picks: { sea: "water|cloth", land: "leaf|sand|pine" },
	parts: [
		{ part: "ball", of: "$sea", size: [30, 30] },
		{ part: "ball", of: "$land", shade: 4.4, at: [-3, 5], size: [13, 8] },
		{ part: "ball", of: "$land", shade: 4.4, at: [3, 8], size: [10, 6] },
		{ part: "ball", of: "$land", shade: 3.6, at: [4, -6], size: [11, 8] },
		{ part: "ball", of: "$land", shade: 3.4, at: [-9, -4], size: [5, 5] },
		{ part: "bar", of: "sky", shade: 6, from: [-1, 1], to: [11, 2], thick: 2, thin: 1 },
		{ part: "bar", of: "sky", shade: 4.6, from: [-11, -1], to: [-3, -1], thick: 1 },
	],
};
