import type { IBlockRecipe } from "#/doc/pixels/block/recipe";

/** The dark glass of a window by day, a glint across it. */
export const WINDOW_PANE: IBlockRecipe["parts"] = [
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
];
