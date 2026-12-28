import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STREAK_CLOUD: IBlockRecipe = {
	id: "streak-cloud",
	name: "Streak cloud",
	tags: "sky cirrus thin wisp evening",
	floats: true,
	parts: [
		{
			part: "box",
			of: "sky",
			shade: 5.6,
			at: [[-7, 7], 5],
			size: [[24, 36], 2],
			round: 1,
			isFlat: true,
		},
		{
			part: "box",
			of: "sky",
			shade: 6.6,
			at: [0, 2],
			size: [[44, 58], 3],
			round: 1.5,
			isFlat: true,
		},
		{
			part: "box",
			of: "sky",
			shade: 5.4,
			at: [[-12, 12], 0],
			size: [[22, 32], 2],
			round: 1,
			isFlat: true,
		},
		{
			part: "box",
			of: "sky",
			shade: 6.6,
			at: [[-14, 14], 5],
			size: [[8, 14], 2],
			round: 1,
			isFlat: true,
		},
	],
};
