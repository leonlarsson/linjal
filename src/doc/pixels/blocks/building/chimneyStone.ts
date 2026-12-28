import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHIMNEY_STONE: IBlockRecipe = {
	id: "chimney-stone",
	name: "Stone chimney",
	tags: "roof cottage",
	floats: true,
	parts: [
		{ part: "tube", texture: "rubble", size: [14, 20], top: 9 },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 20], size: [12, 2] },
		{ part: "box", of: "stone", shade: 4.4, at: [-3, 22], size: [2, 3], isMirrored: true },
		{ part: "box", of: "stone", shade: 5.6, at: [0, 25], size: [10, 2] },
	],
};
