import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TRAPDOOR: IBlockRecipe = {
	id: "trapdoor",
	name: "Trapdoor",
	tags: "hatch floor secret cellar wood iron ring",
	outline: 0.6,
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 4.8,
			points: [
				[-18, 0],
				[-13, 14],
				[13, 14],
				[18, 0],
			],
		},
		{
			part: "shape",
			of: "wood",
			shade: 4,
			texture: {
				layout: { kind: "rows", heights: [5], widths: [99] },
				isTurned: true,
				joint: 1.8,
				vary: 0.8,
				grain: [2, 9, 0.8],
			},
			points: [
				[-15, 1.5],
				[-11, 12.5],
				[11, 12.5],
				[15, 1.5],
			],
			faces: [0, -0.2],
		},
		{ part: "box", of: "metal", shade: 2.6, at: [0, 3], size: [28, 2] },
		{ part: "box", of: "metal", shade: 2.6, at: [0, 9], size: [24, 2] },
		{
			part: "box",
			of: "metal",
			shade: 5.4,
			at: [-12, 3],
			size: [1, 1],
			repeat: { times: 5, by: [6, 0] },
		},
		{ part: "ring", of: "light", shade: 4.6, at: [0, 7], size: [7, 6] },
	],
};
