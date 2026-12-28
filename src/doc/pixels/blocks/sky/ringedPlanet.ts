import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RINGED_PLANET: IBlockRecipe = {
	id: "ringed-planet",
	name: "Ringed planet",
	tags: "sky space world rings",
	floats: true,
	picks: { globe: "sand|brick|cloth", rings: "sand|sky|light" },
	parts: [
		{ part: "ring", of: "$rings", shade: 3, size: [54, 15], thick: 4, from: 0, to: 180 },
		{
			part: "ball",
			of: "$globe",
			shade: 4.4,
			size: [30, 30],
			texture: {
				layout: { kind: "rows", heights: [3, 5, 2], widths: [99] },
				joint: 0,
				gap: 0,
				vary: 1.6,
				relief: 0,
			},
		},
		{ part: "ring", of: "$rings", shade: 5.6, size: [54, 15], thick: 4, from: 180, to: 360 },
		{ part: "ring", of: "$rings", shade: 4, size: [48, 11], thick: 1, from: 190, to: 350 },
	],
};
