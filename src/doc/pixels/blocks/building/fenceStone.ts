import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FENCE_STONE: IBlockRecipe = {
	id: "fence-stone",
	name: "Low stone wall",
	tags: "fence dry field garden",
	parts: [
		{ part: "box", texture: "rubble|dry-stone", size: [32, 11], isFlat: true },
		{
			part: "rock",
			of: "stone",
			shade: 4.6,
			at: [-13, 9],
			size: [8, 5],
			repeat: { times: 5, by: [6.5, 0] },
		},
		{ part: "crown", of: "leaf", leaf: 1, at: [[-14, 14], 3], size: [8, 5], chance: 0.7 },
	],
};
