import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_BRICK: IBlockRecipe = {
	id: "wall-brick",
	name: "Brick wall",
	tags: "piece house red",
	parts: [
		{ part: "box", texture: "brick|brick-old|brick-mixed", size: [24, 24], isFlat: true },
		{ part: "box", texture: "stone-blocks", shade: 3.4, size: [24, 4], isFlat: true },
	],
};
