import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GAS_LAMP: IBlockRecipe = {
	id: "gas-lamp",
	name: "Gas lamp",
	tags: "light street old lantern night post victorian",
	lamp: { at: [0, 34], reach: 44 },
	parts: [
		{ part: "tube", of: "metal", shade: 2, size: [2, 29] },
		{ part: "tube", of: "metal", shade: 2.2, size: [8, 3] },
		{ part: "tube", of: "metal", shade: 2.4, at: [0, 3], size: [5, 6], top: 3 },
		{ part: "bar", of: "metal", shade: 2.6, from: [-5, 25], to: [5, 25], thick: 1 },
		{
			part: "pixels",
			of: "metal",
			shade: 2.4,
			at: [0, 28],
			rows: [
				"....4....",
				"...444...",
				"..44445..",
				"444444555",
				".3lllll4.",
				".3lwwwl4.",
				".3lwwwl4.",
				"..3www4..",
				"..3lll4..",
				"..33344..",
				"...333...",
			],
			key: { l: ["light", 5, true], w: ["light", 7, true] },
		},
	],
};
