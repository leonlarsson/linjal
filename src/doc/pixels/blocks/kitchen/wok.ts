import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { STEAM } from "./kitchenParts";

export const WOK: IBlockRecipe = {
	id: "wok",
	name: "Wok",
	tags: "stir fry pan chinese cook",
	about: "A deep round-bottomed pan with a wooden handle, heaped with bright vegetables.",
	outline: 0.9,
	settings: [
		{ id: "pan", name: "Pan", kind: "color", starts: "metal-1" },
		{ id: "handle", name: "Handle", kind: "color", starts: "wood" },
		{
			id: "food",
			name: "In the pan",
			kind: "choice",
			starts: "vegetables",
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
		{ when: "steam", part: "block", block: "steam-wisp", at: [0, 11] },
		{
			id: "handle",
			part: "bar",
			of: "$handle",
			shade: 4.4,
			from: [9, 7],
			to: [19, 11],
			thick: 2,
		},
		{
			when: "food=egg",
			part: "pixels",
			at: [0, 9],
			of: "stone",
			key: { y: ["light", 5], z: ["light", 4] },
			rows: ["....yy......", "..77yyy777..", ".777zzy7777."],
		},
		{
			when: "food=steak",
			part: "pixels",
			at: [0, 9],
			of: "brick",
			key: { f: ["sand", 6] },
			rows: ["..555ff55...", ".4445f5444f.", "3344444444f."],
		},
		{
			when: "food=fish",
			part: "pixels",
			at: [0, 9],
			of: "water",
			key: { e: ["metal", 0] },
			rows: ["6..5555.....", "66555555e5..", ".44555555555"],
		},
		{
			when: "food=vegetables",
			part: "pixels",
			at: [0, 9],
			of: "leaf",
			key: { r: ["brick", 5], y: ["light", 5], o: ["bloom", 4] },
			rows: ["....55..rr....", "..yy566rr55...", ".5yyo45r566yy."],
		},
		{ part: "box", of: "metal", shade: 2, size: [8, 1] },
		{ part: "ball", of: "$pan", shade: 4, at: [0, 9], size: [21, 18], keeps: "bottom" },
		{ part: "box", of: "$pan", shade: 5.8, at: [0, 8], size: [22, 1], isFlat: true },
	],
	versions: [
		{
			id: "two-handled",
			name: "Two-handled wok",
			tags: "restaurant iron big",
			about: "A black iron wok with a loop handle on each side and nothing in it.",
			sets: { pan: "metal-2", handle: "metal", food: "none" },
			parts: {
				handle: { part: "ring", at: [-10, 10], size: [5, 5], thick: 1, isMirrored: true },
			},
		},
	],
};
