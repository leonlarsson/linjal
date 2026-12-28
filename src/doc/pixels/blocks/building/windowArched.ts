import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_ARCHED: IBlockRecipe = {
	id: "window-arched",
	name: "Arched window",
	tags: "church chapel stone gothic round top",
	floats: true,
	lamp: { at: [0, 9], reach: 18 },
	parts: [
		{ part: "box", of: "stone", shade: 5, at: [0, 1], size: [12, 11] },
		{ part: "ball", of: "stone", shade: 5, at: [0, 12], size: [12, 12], keeps: "top" },
		{ part: "box", of: "light", shade: 4.6, glows: true, at: [0, 2], size: [8, 10] },
		{
			part: "ball",
			of: "light",
			shade: 6,
			glows: true,
			at: [0, 12],
			size: [8, 8],
			keeps: "top",
		},
		{ part: "box", of: "metal", shade: 2, at: [0, 2], size: [2, 14], isFlat: true },
		{
			part: "box",
			of: "metal",
			shade: 2,
			at: [0, 6],
			size: [8, 1],
			isFlat: true,
			repeat: { times: 2, by: [0, 5] },
		},
		{ part: "box", of: "stone", shade: 5.6, size: [14, 2] },
	],
};
