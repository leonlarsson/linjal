import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FLYING_BIRD: IBlockRecipe = {
	id: "flying-bird",
	name: "Bird in flight",
	tags: "gull seagull dove flying animal wings",
	outline: 0.4,
	floats: true,
	bobs: 1,
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 5,
			points: [
				[2, 6],
				[8, 7],
				[1, 22],
				[-5, 25],
				[-2, 17],
			],
		},
		{ part: "ball", of: "stone", shade: 6.6, at: [1, 6], size: [20, 7] },
		{
			part: "shape",
			of: "stone",
			shade: 5.6,
			points: [
				[-7, 7],
				[-15, 9],
				[-14, 4],
				[-7, 4],
			],
		},
		{ part: "ball", of: "stone", shade: 6.6, at: [11, 8], size: [7, 7] },
		{
			part: "shape",
			of: "stone",
			shade: 6.6,
			points: [
				[-3, 7],
				[6, 8],
				[-4, 17],
				[-15, 21],
				[-10, 14],
			],
		},
		{
			part: "shape",
			of: "metal",
			shade: 3,
			points: [
				[-9, 19],
				[-19, 22],
				[-12, 15],
			],
		},
		{ part: "pixels", of: "light", shade: 4, at: [16, 6], rows: ["444.", "3344"] },
		{ part: "box", of: "metal", shade: 0, at: [12, 8], size: [1, 1] },
	],
};
