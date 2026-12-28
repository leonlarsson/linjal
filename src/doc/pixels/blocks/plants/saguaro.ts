import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SAGUARO: IBlockRecipe = {
	id: "saguaro",
	name: "Saguaro cactus",
	tags: "desert western arms tall",
	outline: 0.3,
	parts: [
		{ part: "bar", of: "leaf", shade: 3.4, from: [0, 11], to: [-8, 13], thick: 4 },
		{
			part: "box",
			of: "leaf",
			shade: 3.6,
			texture: {
				layout: { kind: "rows", heights: [99], widths: [3] },
				joint: 1.1,
				relief: 0.3,
				vary: 0,
			},
			at: [-9, 11],
			size: [5, [10, 14]],
			round: 2,
		},
		{ part: "bar", of: "leaf", shade: 3.8, from: [0, 15], to: [8, 17], thick: 4 },
		{
			part: "box",
			of: "leaf",
			shade: 4,
			texture: {
				layout: { kind: "rows", heights: [99], widths: [3] },
				joint: 1.1,
				relief: 0.3,
				vary: 0,
			},
			at: [9, 15],
			size: [5, [9, 14]],
			round: 2,
		},
		{
			part: "tube",
			of: "leaf",
			shade: 4,
			texture: {
				layout: { kind: "rows", heights: [99], widths: [3] },
				joint: 1.1,
				relief: 0.2,
				vary: 0,
			},
			size: [8, 32],
		},
		{ part: "ball", of: "leaf", shade: 4.2, at: [0, 32], size: [8, 6], keeps: "top" },
		{ part: "pixels", of: "bloom", at: [0, 34], rows: [".5.6.", "45654"] },
	],
};
