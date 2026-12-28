import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POTTED_CACTUS: IBlockRecipe = {
	id: "potted-cactus",
	name: "Potted cactus",
	tags: "small desk window plant",
	outline: 0.8,
	parts: [
		{
			part: "box",
			of: "leaf",
			shade: 4,
			texture: {
				layout: { kind: "rows", heights: [99], widths: [3] },
				joint: 1.2,
				relief: 0.3,
				vary: 0,
			},
			at: [0, 6],
			size: [8, 11],
			round: 4,
		},
		{ part: "pixels", of: "bloom", at: [0, 16], rows: [".5.", "565"] },
		{ part: "tube", of: "brick", shade: 4, size: [6, 5], top: 9 },
		{ part: "box", of: "brick", shade: 5, at: [0, 5], size: [11, 2] },
	],
};
