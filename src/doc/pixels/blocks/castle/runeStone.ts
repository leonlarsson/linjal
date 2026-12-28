import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RUNE_STONE: IBlockRecipe = {
	id: "rune-stone",
	name: "Rune stone",
	tags: "magic glowing monolith menhir glyph",
	outline: 0.4,
	lamp: { at: [0, 14], reach: 26 },
	picks: { glow: "water|cloth|leaf|light" },
	parts: [
		{ part: "rock", of: "stone", shade: 3.6, size: [18, [28, 32]], moss: "leaf" },
		{
			part: "pixels",
			of: "$glow",
			shade: 5.6,
			glows: true,
			at: [0, 6],
			rows: [
				"...4...",
				"..444..",
				".44.44.",
				"44.5.44",
				".44.44.",
				"..444..",
				"...4...",
				".44444.",
				"...4...",
				"...4...",
				"..444..",
			],
		},
		{ part: "rock", of: "stone", at: [-10, 0], size: [7, 5] },
		{ part: "fronds", of: "leaf", at: [8, 0], count: 5, length: 6 },
	],
};
