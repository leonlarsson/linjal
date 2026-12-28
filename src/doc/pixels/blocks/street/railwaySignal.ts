import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RAILWAY_SIGNAL: IBlockRecipe = {
	id: "railway-signal",
	name: "Railway signal",
	tags: "train semaphore crossing arm",
	outline: 0.5,
	lamp: { at: [3, 37], reach: 14 },
	parts: [
		{ part: "tube", of: "stone", shade: 5.6, size: [3, 42], top: 2 },
		{ part: "box", of: "metal", shade: 2.4, size: [8, 3] },
		{ part: "bar", of: "metal", shade: 2.6, from: [2, 3], to: [2, 34] },
		{
			part: "shape",
			of: "brick",
			shade: 4,
			points: [
				[2, 37],
				[-18, 37],
				[-15, 39.5],
				[-18, 42],
				[2, 42],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 7,
			points: [
				[-9, 37],
				[-12, 37],
				[-12, 42],
				[-9, 42],
			],
		},
		{ part: "box", of: "metal", shade: 1.4, at: [3, 35], size: [4, 8] },
		{ part: "ball", of: "brick", shade: 5, glows: true, at: [3, 41], size: [3, 3] },
		{ part: "ball", of: "leaf", shade: 2, at: [3, 37], size: [3, 3] },
		{ part: "tube", of: "metal", shade: 3, at: [0, 42], size: [3, 5], top: 0 },
	],
};
