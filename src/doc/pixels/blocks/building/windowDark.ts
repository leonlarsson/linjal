import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_DARK: IBlockRecipe = {
	id: "window-dark",
	name: "Dark window",
	tags: "house glass day pane",
	floats: true,
	parts: [
		{ part: "box", of: "wood", shade: 3, size: [12, 15] },
		{ part: "box", of: "water", shade: 2, at: [0, 3], size: [8, 10], isFlat: true },
		{
			part: "shape",
			of: "water",
			shade: 4.6,
			points: [
				[-4, 6],
				[3, 13],
				[4, 13],
				[4, 11],
				[-4, 3],
			],
		},
		{ part: "box", of: "wood", shade: 3, at: [0, 3], size: [2, 10], isFlat: true },
		{ part: "box", of: "wood", shade: 3, at: [0, 8], size: [8, 1], isFlat: true },
		{ part: "box", of: "wood", shade: 5, size: [14, 2] },
	],
};
