import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CURTAINS: IBlockRecipe = {
	id: "curtains",
	name: "Curtains",
	tags: "window drapes light",
	outline: 0.7,
	floats: true,
	picks: { cloth: "bloom|cloth|leaf|brick" },
	parts: [
		{ part: "box", of: "wood", shade: 5, at: [0, 4], size: [22, 26] },
		{ part: "box", of: "sky", shade: 5, at: [0, 6], size: [18, 22], isFlat: true },
		{
			part: "pixels",
			at: [0, 8],
			of: "sky",
			rows: [".......67", "......67.", ".....67..", "....67...", "...67....", "..67....."],
		},
		{ part: "box", of: "wood", shade: 5, at: [0, 6], size: [2, 22] },
		{ part: "box", of: "wood", shade: 5, at: [0, 16], size: [18, 2] },
		{ part: "box", of: "wood", shade: 5.4, at: [0, 3], size: [26, 2] },
		{
			part: "shape",
			of: "$cloth",
			shade: 4,
			texture: { layout: { kind: "rows", heights: [99], widths: [3] }, joint: 1, relief: 0.5 },
			points: [
				[-15, 32],
				[-3, 32],
				[-5, 22],
				[-11, 14],
				[-9, 0],
				[-15, 0],
			],
			isMirrored: true,
		},
		{ part: "box", of: "light", shade: 5, at: [-12, 13], size: [6, 2], isMirrored: true },
		{ part: "box", of: "wood", shade: 3.6, at: [0, 31], size: [34, 2] },
		{ part: "ball", of: "light", shade: 4.6, at: [-17, 32], size: [4, 4], isMirrored: true },
	],
};
