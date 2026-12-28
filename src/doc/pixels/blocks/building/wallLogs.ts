import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_LOGS: IBlockRecipe = {
	id: "wall-logs",
	name: "Log wall",
	tags: "piece cabin wood round",
	parts: [
		{ part: "box", texture: "logs", size: [24, 24], isFlat: true },
		{
			part: "ball",
			of: "wood",
			shade: 5.4,
			at: [-11, 2],
			size: [4, 4],
			repeat: { times: 6, by: [0, 4] },
			isMirrored: true,
		},
		{
			part: "box",
			of: "wood",
			shade: 3.6,
			at: [-11, 1.5],
			size: [1, 1],
			repeat: { times: 6, by: [0, 4] },
			isMirrored: true,
		},
	],
};
