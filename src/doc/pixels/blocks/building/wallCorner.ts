import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_CORNER: IBlockRecipe = {
	id: "wall-corner",
	name: "Wall corner",
	tags: "quoins piece stone edge house",
	parts: [
		{ part: "box", texture: "brick", size: [12, 24], isFlat: true },
		{
			part: "box",
			of: "stone",
			shade: 5.2,
			at: [-2, 0],
			size: [8, 4],
			repeat: { times: 3, by: [0, 8] },
		},
		{
			part: "box",
			of: "stone",
			shade: 4.6,
			at: [-4, 4],
			size: [4, 4],
			repeat: { times: 3, by: [0, 8] },
		},
	],
};
