import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PIER: IBlockRecipe = {
	id: "pier",
	name: "Pier",
	tags: "dock jetty harbor sea boards",
	outline: 0.4,
	parts: [
		{ part: "tube", of: "wood", shade: 2.6, at: [-14, 0], size: [4, 12], isMirrored: true },
		{
			part: "bar",
			of: "wood",
			shade: 2.4,
			from: [-14, 2],
			to: [14, 10],
			thick: 2,
			isMirrored: true,
		},
		{
			part: "box",
			of: "wood",
			shade: 4.8,
			texture: {
				layout: { kind: "rows", heights: [4], widths: [99] },
				isTurned: true,
				joint: 1.6,
				vary: 0.6,
			},
			at: [0, 12],
			size: [44, 4],
			faces: [0, -0.2],
		},
		{ part: "box", of: "wood", shade: 2.6, at: [0, 11], size: [44, 2], isFlat: true },
		{ part: "tube", of: "wood", shade: 3.8, at: [-19, 0], size: [5, 23], isMirrored: true },
		{ part: "tube", of: "leaf", shade: 2.4, at: [-19, 0], size: [5, 3], isMirrored: true },
		{ part: "ball", of: "wood", shade: 5.6, at: [-19, 23], size: [5, 2], isMirrored: true },
		{ part: "tube", of: "sand", shade: 5, at: [-19, 17], size: [7, 3], isMirrored: true },
		{ part: "bar", of: "sand", shade: 4.4, from: [-17, 18], to: [17, 18], sag: 3 },
	],
};
