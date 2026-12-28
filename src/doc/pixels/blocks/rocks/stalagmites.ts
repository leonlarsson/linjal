import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STALAGMITES: IBlockRecipe = {
	id: "stalagmites",
	name: "Stalagmites",
	tags: "cave spikes floor limestone",
	parts: [
		{
			part: "tube",
			of: "stone",
			shade: 2.8,
			texture: {
				layout: { kind: "rows", heights: [3, 4], widths: [99] },
				joint: 0.8,
				relief: 0.4,
				vary: 0.4,
			},
			at: [-10, 0],
			size: [10, [15, 21]],
			top: 0,
		},
		{
			part: "tube",
			of: "stone",
			shade: 3.2,
			texture: {
				layout: { kind: "rows", heights: [3, 4], widths: [99] },
				joint: 0.8,
				relief: 0.4,
				vary: 0.4,
			},
			at: [10, 0],
			size: [9, [12, 17]],
			top: 0,
		},
		{
			part: "tube",
			of: "stone",
			shade: 4,
			texture: {
				layout: { kind: "rows", heights: [4, 3], widths: [99] },
				joint: 0.9,
				relief: 0.4,
				vary: 0.4,
			},
			at: [1, 0],
			size: [13, [24, 31]],
			top: 0,
		},
		{ part: "tube", of: "stone", shade: 3.6, at: [-15, 0], size: [6, [5, 8]], top: 0 },
		{ part: "tube", of: "stone", shade: 4, at: [-5, 0], size: [6, [6, 10]], top: 0 },
		{ part: "tube", of: "stone", shade: 4, at: [15, 0], size: [5, [4, 7]], top: 0 },
	],
};
