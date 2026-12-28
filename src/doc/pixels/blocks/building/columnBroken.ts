import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COLUMN_BROKEN: IBlockRecipe = {
	id: "column-broken",
	name: "Broken column",
	tags: "pillar ruin temple marble old",
	outline: 0.4,
	parts: [
		{
			part: "tube",
			of: "stone",
			shade: 5,
			at: [0, 4],
			size: [10, [12, 20]],
			texture: {
				layout: { kind: "rows", heights: [3], widths: [99] },
				isTurned: true,
				joint: 1.3,
			},
		},
		{ part: "rock", of: "stone", shade: 5.4, at: [0, 14], size: [10, [4, 9]], moss: "leaf" },
		{ part: "tube", of: "stone", shade: 5.2, at: [0, 2], size: [13, 3], top: 11 },
		{ part: "box", of: "stone", shade: 4.6, size: [16, 2] },
		{ part: "ball", of: "stone", shade: 5, at: [14, 4], size: [9, 9] },
		{ part: "ball", of: "stone", shade: 3.8, at: [14, 4], size: [5, 5] },
		{ part: "rock", of: "stone", shade: 5, at: [-11, 0], size: [[5, 8], 4] },
	],
};
