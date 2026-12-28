import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FENCE_IRON: IBlockRecipe = {
	id: "fence-iron",
	name: "Iron fence",
	tags: "railing spikes park cemetery",
	parts: [
		{
			part: "box",
			of: "metal",
			shade: 2,
			at: [0, 3],
			size: [32, 1],
			repeat: { times: 2, by: [0, 10] },
		},
		{
			part: "pixels",
			of: "metal",
			at: [-14, 0],
			rows: [
				".4.",
				"343",
				".3.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
				".2.",
			],
			repeat: { times: 8, by: [4, 0] },
		},
		{ part: "tube", of: "metal", shade: 2.4, at: [-16, 0], size: [2, 18], isMirrored: true },
		{ part: "ball", of: "metal", shade: 3.4, at: [-16, 19], size: [4, 4], isMirrored: true },
	],
};
