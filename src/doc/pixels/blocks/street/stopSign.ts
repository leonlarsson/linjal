import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STOP_SIGN: IBlockRecipe = {
	id: "stop-sign",
	name: "Stop sign",
	tags: "road red octagon traffic",
	outline: 0.6,
	parts: [
		{ part: "tube", of: "metal", shade: 4, size: [2, 26] },
		{
			part: "pixels",
			at: [0, 18],
			of: "brick",
			shade: 3,
			rows: [
				"....wwwwwwwwwww....",
				"...w44444444444w...",
				"..w4444444444444w..",
				".w444444444444444w.",
				"w44444444444444444w",
				"w4www4www4www4www4w",
				"w4w4444w44w4w4w4w4w",
				"w4www44w44w4w4www4w",
				"w444w44w44w4w4w444w",
				"w4www44w44www4w444w",
				"w44444444444444444w",
				".w444444444444444w.",
				"..w4444444444444w..",
				"...w44444444444w...",
				"....wwwwwwwwwww....",
			],
			key: { w: ["stone", 7] },
		},
	],
};
