import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COLUMN: IBlockRecipe = {
	id: "column",
	name: "Column",
	tags: "pillar temple marble greek roman",
	outline: 0.4,
	parts: [
		{
			part: "tube",
			of: "stone",
			shade: 5,
			at: [0, 4],
			size: [10, 34],
			top: 8,
			texture: {
				layout: { kind: "rows", heights: [3], widths: [99] },
				isTurned: true,
				joint: 1.3,
			},
		},
		{ part: "box", of: "stone", shade: 4.6, size: [16, 2] },
		{ part: "tube", of: "stone", shade: 5.2, at: [0, 2], size: [13, 3], top: 11 },
		{ part: "tube", of: "stone", shade: 5.2, at: [0, 37], size: [9, 3], top: 13 },
		{ part: "box", of: "stone", shade: 5.6, at: [0, 40], size: [16, 3] },
	],
};
