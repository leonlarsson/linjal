import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FULL_MOON: IBlockRecipe = {
	id: "full-moon",
	name: "Full moon",
	tags: "sky night lunar",
	floats: true,
	lamp: { at: [0, 0], reach: 60 },
	parts: [
		{ part: "ball", of: "sand", shade: 5, glows: true, size: [27, 27] },
		{ part: "ball", of: "sand", shade: 7, glows: true, at: [1, 1], size: [25, 25] },
		{ part: "ball", of: "sand", shade: 5.4, glows: true, at: [-4, 4], size: [8, 6] },
		{ part: "ball", of: "sand", shade: 5.4, glows: true, at: [5, -4], size: [6, 5] },
		{ part: "ball", of: "sand", shade: 5.4, glows: true, at: [-3, -7], size: [5, 3] },
		{ part: "ball", of: "sand", shade: 6, glows: true, at: [6, 6], size: [4, 4] },
		{ part: "ball", of: "sand", shade: 6, glows: true, at: [-8, -2], size: [3, 3] },
	],
};
