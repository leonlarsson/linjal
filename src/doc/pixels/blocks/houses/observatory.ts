import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const OBSERVATORY: IBlockRecipe = {
	id: "observatory",
	name: "Observatory",
	tags: "telescope stars astronomy dome science",
	outline: 0.4,
	parts: [
		{
			part: "tube",
			of: "stone",
			shade: 5,
			texture: { layout: { kind: "rows", heights: [6], widths: [12] }, joint: 0.8 },
			size: [44, 20],
		},
		{ part: "ball", of: "metal", shade: 4.4, at: [0, 21], size: [42, 42], keeps: "top" },
		{ part: "ring", of: "metal", shade: 3.6, at: [0, 21], size: [22, 41], from: 0, to: 180 },
		{
			part: "shape",
			of: "metal",
			shade: 0.4,
			points: [
				[4, 24],
				[12, 24],
				[16, 37],
				[10, 41],
				[5, 42],
			],
		},
		{ part: "bar", of: "stone", shade: 5.6, from: [9, 27], to: [20, 45], thick: 5 },
		{ part: "bar", of: "light", shade: 4.6, from: [18, 42], to: [20, 45], thick: 7 },
		{ part: "tube", of: "stone", shade: 5.6, at: [0, 19], size: [48, 3] },
		{
			part: "pixels",
			at: [-14, 6],
			rows: [".222.", "2ddd2", "2dad2", "2add2", "2ddd2", "2ddd2", "66666"],
			key: { d: ["water", 2], a: ["water", 4] },
			isMirrored: true,
		},
		{ part: "box", of: "stone", shade: 6, at: [0, 0], size: [12, 13] },
		{ part: "box", of: "wood", shade: 3, at: [0, 0], size: [8, 11] },
		{ part: "box", of: "wood", shade: 1.4, at: [0, 0], size: [2, 11], isFlat: true },
		{ part: "tube", of: "stone", shade: 4, size: [48, 2] },
	],
};
