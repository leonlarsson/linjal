import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TORNADO: IBlockRecipe = {
	id: "tornado",
	name: "Tornado",
	tags: "sky weather twister whirlwind storm",
	floats: true,
	sways: 2,
	parts: [
		{ part: "puff", of: "metal", shade: 2.4, at: [3, 40], size: [48, 12] },
		{ part: "ball", of: "metal", shade: 3, at: [3, 40], size: [38, 7] },
		{ part: "ball", of: "metal", shade: 4.4, at: [1, 36], size: [31, 6] },
		{ part: "ball", of: "metal", shade: 3.2, at: [4, 32], size: [26, 6] },
		{ part: "ball", of: "metal", shade: 4.6, at: [1, 28], size: [21, 5] },
		{ part: "ball", of: "metal", shade: 3.2, at: [-2, 24], size: [18, 5] },
		{ part: "ball", of: "metal", shade: 4.6, at: [0, 20], size: [14, 5] },
		{ part: "ball", of: "metal", shade: 3.2, at: [2, 16], size: [11, 5] },
		{ part: "ball", of: "metal", shade: 4.6, at: [1, 12], size: [8, 5] },
		{ part: "ball", of: "metal", shade: 3.2, at: [-1, 8], size: [6, 5] },
		{ part: "ball", of: "metal", shade: 4.4, at: [0, 4], size: [4, 5] },
		{ part: "puff", of: "sand", shade: 3.6, size: [22, 6] },
	],
};
