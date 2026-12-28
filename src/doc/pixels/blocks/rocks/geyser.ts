import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GEYSER: IBlockRecipe = {
	id: "geyser",
	name: "Geyser",
	tags: "hot water steam spring eruption",
	parts: [
		{
			part: "tube",
			of: "sky",
			shade: 5.4,
			texture: { layout: { kind: "plain" }, grain: [1.2, 8, 2] },
			at: [0, 5],
			size: [5, 30],
			top: 11,
		},
		{ part: "puff", of: "sky", shade: 6, at: [0, 29], size: [27, 16] },
		{ part: "puff", of: "sky", shade: 5.4, at: [[-11, -8], 22], size: [10, 7] },
		{ part: "puff", of: "sky", shade: 6, at: [[8, 11], 20], size: [9, 7] },
		{
			part: "pixels",
			of: "sky",
			at: [
				[-15, 15],
				[8, 24],
			],
			rows: ["7"],
			repeat: { times: 9, by: [0, 0] },
		},
		{
			part: "tube",
			of: "sand",
			shade: 4,
			texture: {
				layout: { kind: "rows", heights: [2], widths: [99] },
				joint: 0.8,
				relief: 0.5,
				vary: 0.6,
			},
			size: [28, 7],
			top: 9,
		},
		{ part: "box", of: "water", shade: 5, at: [0, 6], size: [7, 1] },
	],
};
