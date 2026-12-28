import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_STONE: IBlockRecipe = {
	id: "wall-stone",
	name: "Stone wall",
	tags: "piece house rubble castle",
	parts: [{ part: "box", texture: "rubble|ashlar|stone-blocks", size: [24, 24], isFlat: true }],
};
