import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const YURT: IBlockRecipe = {
	id: "yurt",
	name: "Yurt",
	tags: "ger nomad felt round tent mongolia steppe",
	outline: 0.4,
	parts: [
		{ part: "tube", of: "metal", shade: 2.4, at: [3, 27], size: [2, 8] },
		{ part: "tube", of: "stone", shade: 5.8, size: [42, 14], top: 41 },
		{ part: "tube", of: "stone", shade: 6, at: [0, 14], size: [44, 14], top: 10, bulge: 1.5 },
		{ part: "tube", of: "wood", shade: 3.6, at: [0, 27], size: [10, 2] },
		{
			part: "tube",
			of: "brick|cloth",
			shade: 3.6,
			at: [0, 12],
			size: [43, 3],
			texture: {
				layout: { kind: "rows", heights: [3], widths: [3] },
				second: ["light", -1, 1],
			},
		},
		{ part: "tube", of: "sand", shade: 3.4, at: [0, 5], size: [42, 1] },
		{ part: "bar", of: "sand", shade: 4, from: [-14, 15], to: [-5, 27], isMirrored: true },
		{ part: "box", of: "brick", shade: 3, at: [0, 0], size: [14, 15] },
		{ part: "box", of: "brick", shade: 4.6, at: [-3, 1], size: [5, 12], isMirrored: true },
		{
			part: "pixels",
			of: "light",
			shade: 4.6,
			at: [-3, 4],
			rows: [".4.", "4.4", ".4.", "...", ".4.", "4.4", ".4."],
			isMirrored: true,
		},
	],
};
