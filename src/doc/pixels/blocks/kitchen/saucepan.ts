import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { LID, STEAM } from "./kitchenParts";

export const SAUCEPAN: IBlockRecipe = {
	id: "saucepan",
	name: "Saucepan",
	tags: "pot cook kitchen",
	about: "A round pan with one long dark handle and a lid.",
	outline: 0.9,
	picks: { pan: "metal|brick|cloth" },
	settings: [
		{ id: "handle", name: "Handle", kind: "color", starts: "metal-2" },
		LID,
		{
			id: "filling",
			name: "What's in it",
			hint: "Its color, seen while the lid is off.",
			kind: "color",
			starts: "brick",
		},
		STEAM,
	],
	parts: [
		{ when: "steam", part: "block", block: "steam-wisp", at: [0, 8] },
		{ id: "handle", part: "bar", of: "$handle", shade: 4, from: [5, 6], to: [12, 7], thick: 2 },
		{ id: "side", part: "tube", of: "$pan", shade: 4, size: [11, 7] },
		{ id: "rim", part: "box", of: "$pan", shade: 5.2, at: [0, 7], size: [13, 1] },
		{
			id: "filling",
			when: "!lid",
			part: "box",
			of: "$filling",
			shade: 4.4,
			at: [0, 7],
			size: [9, 1],
			isFlat: true,
		},
		{
			id: "lid",
			when: "lid",
			part: "box",
			of: "$pan",
			shade: 5.4,
			at: [0, 7],
			size: [13, 2],
			round: 1,
		},
		{ id: "knob", when: "lid", part: "box", of: "$handle", shade: 4, at: [0, 9], size: [2, 1] },
	],
	versions: [
		{
			id: "copper",
			name: "Copper pan",
			tags: "copper brass",
			about: "A polished copper pan with a long brass handle.",
			sets: { pan: "brick+1", handle: "light" },
			parts: { side: { of: "brick" } },
		},
		{
			id: "enamel",
			name: "Enamel milk pan",
			tags: "milk white blue rim small",
			about: "A small white enamel pan with a blue rim and handle and no lid, full of milk.",
			sets: { pan: "stone+2", handle: "cloth", lid: false, filling: "stone+3" },
			parts: {
				side: { size: [9, 7], top: 10 },
				rim: { of: "cloth", shade: 4, size: [12, 1] },
				filling: { size: [8, 1] },
			},
		},
		{
			id: "steel",
			name: "Steel saucepan",
			tags: "stainless glass lid tall",
			about: "A tall steel pan with a domed glass lid.",
			sets: { pan: "metal+1", handle: "metal" },
			parts: {
				side: { size: [12, 9], texture: "brushed" },
				handle: { from: [6, 8], to: [14, 9] },
				rim: { at: [0, 9], size: [14, 1] },
				filling: { at: [0, 9] },
				lid: { part: "ball", of: "sky", shade: 5, at: [0, 10], size: [12, 7], keeps: "top" },
				knob: { at: [0, 13] },
			},
		},
	],
};
