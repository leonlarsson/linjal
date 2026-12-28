import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_LEVER: IBlockRecipe = {
	id: "wall-lever",
	name: "Lever",
	tags: "switch pull handle game mechanism",
	outline: 1,
	parts: [
		{ part: "bar", of: "wood", shade: 4.4, from: [0, 3], to: [7, 13], thick: 2 },
		{ part: "ball", of: "bloom", shade: 4, at: [8, 14], size: [6, 6] },
		{ part: "ball", of: "metal", shade: 3, at: [0, 3], size: [10, 10], keeps: "top" },
		{ part: "box", texture: "stone-blocks", shade: 4.6, size: [16, 4] },
	],
};
