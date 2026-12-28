import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CANDLE_STAND: IBlockRecipe = {
	id: "candle-stand",
	name: "Candle stand",
	tags: "candelabra light church gothic",
	outline: 0.4,
	lamp: { at: [0, 34], reach: 30 },
	parts: [
		{ part: "tube", of: "light", shade: 3, size: [10, 2], top: 6 },
		{ part: "tube", of: "light", shade: 3.6, at: [0, 2], size: [2, 24] },
		{ part: "ball", of: "light", shade: 4.6, at: [0, 13], size: [4, 4] },
		{
			part: "ring",
			of: "light",
			shade: 3.8,
			at: [0, 26],
			size: [18, 14],
			thick: 1.6,
			from: 180,
			to: 360,
		},
		{ part: "tube", of: "light", shade: 4.6, at: [-8, 26], size: [4, 2], isMirrored: true },
		{ part: "tube", of: "light", shade: 4.6, at: [0, 26], size: [4, 2] },
		{
			part: "pixels",
			of: "stone",
			at: [-8.5, 28],
			rows: [".f", "fy", "yy", "56", "56", "56", "56"],
			key: { f: ["light", 4, true], y: ["light", 7, true] },
			isMirrored: true,
		},
		{
			part: "pixels",
			of: "stone",
			at: [0, 28],
			rows: [".f", "fy", "yy", "56", "56", "56", "56", "56", "56"],
			key: { f: ["light", 4, true], y: ["light", 7, true] },
		},
	],
};
