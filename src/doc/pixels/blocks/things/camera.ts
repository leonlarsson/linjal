import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAMERA: IBlockRecipe = {
	id: "camera",
	name: "Camera",
	tags: "photo picture lens",
	outline: 1,
	parts: [
		{ part: "box", of: "metal", shade: 5, at: [0, 10], size: [8, 4], round: 1 },
		{ part: "box", of: "brick", shade: 4, at: [-6, 11], size: [3, 2] },
		{ part: "box", of: "metal", shade: 5, size: [20, 12], round: 1 },
		{ part: "box", of: "metal", shade: 1.6, at: [0, 2], size: [20, 7] },
		{ part: "ball", of: "metal", shade: 5, at: [0, 5.5], size: [11, 11] },
		{ part: "ball", of: "water", shade: 1.6, at: [0, 5.5], size: [8, 7] },
		{ part: "pixels", at: [1, 6], of: "sky", rows: ["67", ".6"] },
		{ part: "pixels", at: [7, 9], of: "light", rows: ["66"] },
	],
};
