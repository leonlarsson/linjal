import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SILO: IBlockRecipe = {
	id: "silo",
	name: "Silo",
	tags: "farm grain tower",
	outline: 0.4,
	parts: [
		{
			part: "tube",
			of: "stone",
			shade: 4.6,
			texture: {
				layout: { kind: "rows", heights: [4], widths: [9, 6] },
				joint: 1.2,
				vary: 0.6,
			},
			size: [18, 42],
		},
		{
			part: "tube",
			of: "metal",
			shade: 3,
			at: [0, 9],
			size: [19, 1],
			repeat: { times: 4, by: [0, 9] },
		},
		{ part: "ball", of: "metal", shade: 4.4, at: [0, 42], size: [20, 16], keeps: "top" },
		{ part: "ball", of: "metal", shade: 3, at: [0, 50], size: [4, 4] },
		{
			part: "bar",
			of: "metal",
			shade: 1.6,
			from: [-5, 6],
			to: [-5, 45],
			repeat: { times: 2, by: [4, 0] },
		},
		{
			part: "box",
			of: "metal",
			shade: 1.6,
			at: [-3, 7],
			size: [4, 1],
			repeat: { times: 13, by: [0, 3] },
			isFlat: true,
		},
	],
};
