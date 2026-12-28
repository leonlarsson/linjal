import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WASHING_MACHINE: IBlockRecipe = {
	id: "washing-machine",
	name: "Washing machine",
	tags: "laundry clothes appliance",
	outline: 0.9,
	parts: [
		{ part: "box", of: "stone", shade: 6, size: [22, 25], round: 1 },
		{ part: "box", of: "stone", shade: 4.6, at: [0, 19], size: [20, 1], isFlat: true },
		{ part: "box", of: "stone", shade: 4.8, at: [-6, 21], size: [6, 2] },
		{ part: "ball", of: "metal", shade: 4, at: [6, 22], size: [4, 4] },
		{ part: "pixels", at: [1, 21], of: "leaf", glows: true, rows: ["5.5"] },
		{ part: "ball", of: "metal", shade: 5, at: [0, 10], size: [16, 16] },
		{ part: "ball", of: "water", shade: 2.6, at: [0, 10], size: [12, 12] },
		{
			part: "pixels",
			at: [0, 5],
			of: "bloom",
			key: { s: ["sky", 6], c: ["light", 5] },
			rows: [
				".......s..",
				"........s.",
				"..........",
				".sss..44..",
				"s44ss444cc",
				".444sscccc",
				".44444ccc.",
				"...444c...",
			],
		},
	],
};
