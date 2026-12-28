import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PARK_BENCH: IBlockRecipe = {
	id: "park-bench",
	name: "Park bench",
	tags: "seat street garden wood",
	outline: 0.6,
	parts: [
		{ part: "box", of: "metal", shade: 2, at: [-11, 0], size: [2, 14], isMirrored: true },
		{ part: "box", of: "wood", shade: 4.6, at: [0, 11], size: [28, 3] },
		{ part: "box", of: "wood", shade: 4.2, at: [0, 7], size: [28, 3] },
		{ part: "box", of: "wood", shade: 5, at: [0, 4], size: [30, 2], faces: [0, -0.5] },
		{ part: "box", of: "wood", shade: 3, at: [0, 3], size: [30, 1] },
		{ part: "box", of: "metal", shade: 2.4, at: [-13, 0], size: [2, 8], isMirrored: true },
		{ part: "box", of: "metal", shade: 3, at: [-13, 8], size: [4, 1], isMirrored: true },
	],
};
