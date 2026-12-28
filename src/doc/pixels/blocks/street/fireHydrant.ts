import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FIRE_HYDRANT: IBlockRecipe = {
	id: "fire-hydrant",
	name: "Fire hydrant",
	tags: "water street red",
	outline: 1,
	picks: { paint: "brick|brick|light" },
	parts: [
		{ part: "box", of: "$paint", shade: 3, size: [11, 2] },
		{ part: "tube", of: "$paint", shade: 4, at: [0, 2], size: [7, 9] },
		{ part: "box", of: "$paint", shade: 3.4, at: [-5, 6], size: [3, 4], isMirrored: true },
		{ part: "box", of: "metal", shade: 5, at: [-6.5, 7], size: [1, 2], isMirrored: true },
		{ part: "box", of: "$paint", shade: 4, at: [0, 11], size: [9, 1] },
		{ part: "ball", of: "$paint", shade: 4.4, at: [0, 12], size: [7, 7], keeps: "top" },
		{ part: "box", of: "metal", shade: 5, at: [0, 15], size: [2, 2] },
		{ part: "ball", of: "metal", shade: 5, at: [0, 7.5], size: [4, 4] },
	],
};
