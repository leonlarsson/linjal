import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_TORCH: IBlockRecipe = {
	id: "wall-torch",
	name: "Wall torch",
	tags: "fire light dungeon flame sconce",
	floats: true,
	lamp: { at: [0, 14], reach: 34 },
	parts: [
		{ part: "flame", at: [0, 11], size: [7, 11] },
		{ part: "tube", of: "wood", shade: 3.6, at: [0, 2], size: [2, 9], top: 3 },
		{ part: "tube", of: "metal", shade: 3, at: [0, 9], size: [4, 3], top: 6 },
		{ part: "box", of: "metal", shade: 2.4, at: [0, 4], size: [6, 2] },
		{ part: "box", of: "metal", shade: 2, at: [0, 0], size: [4, 2] },
	],
};
