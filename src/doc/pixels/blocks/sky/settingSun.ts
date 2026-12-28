import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SETTING_SUN: IBlockRecipe = {
	id: "setting-sun",
	name: "Setting sun",
	tags: "sky sunset sunrise dawn evening horizon",
	floats: true,
	lamp: { at: [0, 8], reach: 70 },
	parts: [
		{ part: "ball", of: "brick", shade: 5, glows: true, size: [46, 46], keeps: "top" },
		{ part: "ball", of: "light", shade: 4, glows: true, size: [40, 40], keeps: "top" },
		{ part: "ball", of: "light", shade: 6, glows: true, size: [32, 32], keeps: "top" },
		{
			part: "box",
			of: "bloom",
			shade: 4.6,
			at: [-13, 6],
			size: [[20, 26], 2],
			round: 1,
			isFlat: true,
		},
		{
			part: "box",
			of: "bloom",
			shade: 4.6,
			at: [12, 11],
			size: [[18, 24], 2],
			round: 1,
			isFlat: true,
		},
		{ part: "box", of: "bloom", shade: 4, at: [6, 2], size: [[14, 18], 1], isFlat: true },
	],
};
