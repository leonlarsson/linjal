import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FENCE_RAIL: IBlockRecipe = {
	id: "fence-rail",
	name: "Rail fence",
	tags: "farm wood paddock ranch",
	parts: [
		{ part: "bar", of: "wood", shade: 4.4, from: [-16, 4], to: [16, [4, 5]], thick: 2 },
		{ part: "bar", of: "wood", shade: 4.8, from: [-16, 9], to: [16, [8, 10]], thick: 2 },
		{
			part: "tube",
			of: "wood",
			shade: 3.6,
			at: [-11, 0],
			size: [4, 13],
			repeat: { times: 2, by: [22, 0] },
		},
		{
			part: "ball",
			of: "wood",
			shade: 5.4,
			at: [-11, 13],
			size: [4, 2],
			repeat: { times: 2, by: [22, 0] },
		},
	],
};
