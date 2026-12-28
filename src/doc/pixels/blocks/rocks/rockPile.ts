import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROCK_PILE: IBlockRecipe = {
	id: "rock-pile",
	name: "Rock pile",
	tags: "rubble stones heap",
	parts: [
		{ part: "rock", shade: 3, at: [0, 6], size: [16, 11] },
		{
			part: "rock",
			at: [-9, 0],
			size: [
				[13, 16],
				[9, 12],
			],
		},
		{
			part: "rock",
			shade: 4.4,
			at: [8, 0],
			size: [
				[14, 17],
				[10, 13],
			],
		},
		{ part: "rock", shade: 4.2, at: [[-3, 1], 0], size: [11, 7] },
		{ part: "rock", shade: 3.8, at: [15, 0], size: [6, 4] },
		{ part: "rock", shade: 3.8, at: [-16, 0], size: [5, 3] },
	],
};
