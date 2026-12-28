import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FENCE_PICKET: IBlockRecipe = {
	id: "fence-picket",
	name: "Picket fence",
	tags: "garden white wood",
	parts: [
		{
			part: "box",
			of: "stone",
			shade: 5,
			at: [0, 3],
			size: [32, 2],
			repeat: { times: 2, by: [0, 5] },
		},
		{
			part: "box",
			of: "stone",
			shade: 6.3,
			at: [-14, 0],
			size: [3, 11],
			repeat: { times: 8, by: [4, 0] },
		},
		{
			part: "box",
			of: "stone",
			shade: 6.3,
			at: [-14, 11],
			size: [1, 1],
			repeat: { times: 8, by: [4, 0] },
		},
	],
};
