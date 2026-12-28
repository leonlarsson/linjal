import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_PLANKS: IBlockRecipe = {
	id: "wall-planks",
	name: "Plank wall",
	tags: "piece house wood shed boards",
	parts: [
		{ part: "box", texture: "planks|boards", size: [24, 24], isFlat: true },
		{ part: "box", of: "wood", shade: 2.4, size: [24, 2], isFlat: true },
	],
};
