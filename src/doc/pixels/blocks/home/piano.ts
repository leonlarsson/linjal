import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PIANO: IBlockRecipe = {
	id: "piano",
	name: "Piano",
	tags: "music upright keys",
	outline: 0.8,
	parts: [
		{ part: "box", of: "wood", shade: 2.8, at: [0, 2], size: [34, 24] },
		{ part: "box", of: "wood", shade: 4.2, at: [0, 25], size: [36, 2] },
		{ part: "box", of: "wood", shade: 3.4, at: [0, 18], size: [30, 6] },
		{ part: "box", of: "wood", shade: 3.4, at: [0, 3], size: [30, 8] },
		{ part: "box", of: "stone", shade: 6.8, at: [0, 13], size: [32, 3], isFlat: true },
		{
			part: "pixels",
			at: [0, 14],
			of: "metal",
			rows: ["1.1..1.1.1..1.1..1.1.1..1.1..1", "1.1..1.1.1..1.1..1.1.1..1.1..1"],
		},
		{ part: "box", of: "wood", shade: 4, at: [0, 11], size: [36, 2] },
		{ part: "box", of: "wood", shade: 3.6, at: [-16, 0], size: [3, 16], isMirrored: true },
		{
			part: "pixels",
			at: [0, 17],
			of: "stone",
			key: { n: ["metal", 1] },
			rows: ["66666.66666", "6nn66.6n6n6", "66666.66666", "6n6n6.66nn6", "66666.66666"],
		},
		{ part: "pixels", at: [0, 2], of: "light", rows: ["5..5"] },
	],
};
