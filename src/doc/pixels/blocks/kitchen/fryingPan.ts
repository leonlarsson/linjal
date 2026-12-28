import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { STEAM } from "./kitchenParts";

export const FRYING_PAN: IBlockRecipe = {
	id: "frying-pan",
	name: "Frying pan",
	tags: "skillet fry cook kitchen",
	about: "A low black iron pan with a long handle.",
	outline: 0.9,
	settings: [
		{ id: "pan", name: "Pan", kind: "color", starts: "metal-2" },
		{ id: "handle", name: "Handle", kind: "color", starts: "metal-1" },
		{
			id: "food",
			name: "In the pan",
			kind: "choice",
			starts: "egg",
			choices: [
				{ id: "none", name: "Nothing" },
				{ id: "egg", name: "Fried egg" },
				{ id: "steak", name: "Steak" },
				{ id: "fish", name: "Fish" },
				{ id: "vegetables", name: "Vegetables" },
			],
		},
		STEAM,
	],
	parts: [
		{ when: "steam", part: "block", block: "steam-wisp", at: [0, 5] },
		{ id: "handle", part: "bar", of: "$handle", shade: 4, from: [7, 3], to: [18, 6], thick: 2 },
		{
			when: "food=egg",
			part: "pixels",
			at: [0, 4],
			of: "stone",
			key: { y: ["light", 5], z: ["light", 4] },
			rows: ["....yy......", "..77yyy777..", ".777zzy7777."],
		},
		{
			when: "food=steak",
			part: "pixels",
			at: [0, 4],
			of: "brick",
			key: { f: ["sand", 6] },
			rows: ["..555ff55...", ".4445f5444f.", "3344444444f."],
		},
		{
			when: "food=fish",
			part: "pixels",
			at: [0, 4],
			of: "water",
			key: { e: ["metal", 0] },
			rows: ["6..5555.....", "66555555e5..", ".44555555555"],
		},
		{
			when: "food=vegetables",
			part: "pixels",
			at: [0, 4],
			of: "leaf",
			key: { r: ["brick", 5], y: ["light", 5], o: ["bloom", 4] },
			rows: ["....55..rr....", "..yy566rr55...", ".5yyo45r566yy."],
		},
		{ id: "side", part: "tube", of: "$pan", shade: 4, size: [13, 4], top: 17 },
		{ id: "rim", part: "box", of: "$pan", shade: 5.6, at: [0, 3], size: [18, 1], isFlat: true },
	],
	versions: [
		{
			id: "copper",
			name: "Copper frying pan",
			tags: "brass",
			about: "A shining copper pan with a brass handle.",
			sets: { pan: "brick+1", handle: "light", food: "none" },
		},
		{
			id: "nonstick",
			name: "Red frying pan",
			tags: "nonstick coated modern",
			about: "A red pan with a black handle and a black inside.",
			sets: { pan: "brick", handle: "metal-2", food: "steak" },
			parts: { rim: { of: "metal", shade: 1 } },
		},
		{
			id: "skillet",
			name: "Pan with a wooden handle",
			tags: "old rustic camp",
			about: "A deep old iron pan with a wooden handle.",
			sets: { handle: "wood", food: "vegetables" },
			parts: {
				side: { size: [15, 5], top: 17 },
				rim: { at: [0, 4] },
				handle: { from: [7, 4], to: [19, 8], thick: 3 },
			},
		},
	],
};
