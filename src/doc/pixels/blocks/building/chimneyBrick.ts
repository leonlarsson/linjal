import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHIMNEY_BRICK: IBlockRecipe = {
	id: "chimney-brick",
	name: "Brick chimney",
	tags: "roof smoke house",
	floats: true,
	parts: [
		{ part: "puff", of: "stone", shade: 5.6, at: [2, 24], size: [8, 6] },
		{ part: "puff", of: "stone", shade: 6.2, at: [5, 30], size: [[10, 13], 8] },
		{ part: "box", texture: "brick", size: [10, 17], faces: [0.15, 0] },
		{ part: "box", of: "brick", shade: 5, at: [0, 17], size: [12, 3] },
		{ part: "box", of: "metal", shade: 0.6, at: [0, 20], size: [6, 1], isFlat: true },
		{ part: "tube", of: "brick", shade: 4.6, at: [0, 20], size: [6, 3], isOpen: true },
	],
};
