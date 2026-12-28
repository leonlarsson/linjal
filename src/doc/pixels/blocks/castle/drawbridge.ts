import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DRAWBRIDGE: IBlockRecipe = {
	id: "drawbridge",
	name: "Drawbridge",
	tags: "castle moat gate chains planks",
	outline: 0.4,
	parts: [
		{
			part: "pixels",
			of: "metal",
			at: [17, 6],
			rows: ["44..", "4.4.", ".343", "..33"],
			repeat: { times: 13, by: [-3, 2.2] },
		},
		{ part: "box", texture: "stone-blocks", at: [-26, 0], size: [10, 38] },
		{ part: "box", of: "stone", shade: 5.4, at: [-26, 38], size: [12, 3] },
		{ part: "box", of: "metal", shade: 1, at: [-22, 32], size: [3, 4] },
		{
			part: "box",
			of: "wood",
			shade: 4.6,
			texture: {
				layout: { kind: "rows", heights: [5], widths: [99] },
				isTurned: true,
				joint: 1.6,
				vary: 0.8,
			},
			at: [3, 2],
			size: [50, 4],
		},
		{ part: "box", of: "wood", shade: 2.4, at: [3, 0], size: [48, 2] },
		{
			part: "box",
			of: "metal",
			shade: 2.4,
			at: [-14, 1],
			size: [2, 5],
			repeat: { times: 3, by: [16, 0] },
		},
	],
};
