import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { STEAM } from "./kitchenParts";

export const KETTLE: IBlockRecipe = {
	id: "kettle",
	name: "Kettle",
	tags: "tea water boil whistle kitchen",
	about: "A round-bellied stove kettle with a short spout and a high arched handle.",
	outline: 0.9,
	picks: { body: "metal+1|brick|cloth|leaf+1" },
	settings: [{ id: "handle", name: "Handle", kind: "color", starts: "metal-2" }, STEAM],
	parts: [
		{ when: "steam", part: "block", block: "steam-wisp", at: [-10, 9] },
		{
			id: "handle",
			part: "ring",
			of: "$handle",
			shade: 5.5,
			at: [0, 9],
			size: [12, 13],
			thick: 2,
			from: 0,
			to: 180,
		},
		{
			id: "spout",
			part: "bar",
			of: "$body",
			shade: 4.4,
			from: [-5, 4],
			to: [-10, 9],
			thick: 4,
			thin: 2,
		},
		{ id: "side", part: "tube", of: "$body", shade: 4, size: [14, 8], top: 9, bulge: 1 },
		{ id: "lid", part: "ball", of: "$body", shade: 5, at: [0, 8], size: [9, 4], keeps: "top" },
		{ id: "knob", part: "box", of: "$handle", shade: 4.4, at: [0, 10], size: [2, 2] },
	],
	versions: [
		{
			id: "copper",
			name: "Copper kettle",
			tags: "brass old",
			about: "A copper kettle with a brass handle and knob.",
			sets: { body: "brick+1", handle: "light" },
		},
		{
			id: "electric",
			name: "Electric kettle",
			tags: "jug modern cordless",
			about:
				"A tall jug of pale plastic on a dark base, with a handle at its back and a small red light.",
			sets: { body: "stone+2", handle: "metal-1" },
			parts: {
				handle: { at: [6, 8], size: [9, 11], from: 270, to: 450 },
				spout: { from: [-3, 12], to: [-7, 14], thick: 4 },
				side: { at: [0, 2], size: [12, 12], top: 9, bulge: null },
				lid: { at: [0, 13] },
				knob: { at: [0, 15], size: [3, 1] },
			},
			adds: [
				{ part: "box", of: "metal", shade: 1.6, size: [14, 2] },
				{ part: "box", of: "water", shade: 4, at: [-1, 5], size: [2, 7], isFlat: true },
				{
					part: "box",
					of: "brick",
					shade: 5,
					at: [4, 3],
					size: [2, 1],
					glows: true,
					isFlat: true,
				},
			],
		},
		{
			id: "cast-iron",
			name: "Iron teapot",
			tags: "japanese tetsubin black hobnail",
			about: "A low black iron pot covered in small bumps, with a thin hoop for a handle.",
			sets: { body: "metal-2", handle: "metal-1" },
			parts: {
				handle: { at: [0, 8], size: [14, 15], thick: 1 },
				side: { size: [11, 9], top: 9, bulge: 2.6 },
			},
			adds: [
				{
					part: "pixels",
					at: [0, 2],
					of: "metal",
					rows: [".4.4.4.4.4.", "4.4.4.4.4.4", ".4.4.4.4.4."],
				},
			],
		},
		{
			id: "enamel",
			name: "Enamel kettle",
			tags: "white blue spotted camp",
			about: "A white enamel kettle speckled with blue, with a wooden grip.",
			sets: { body: "stone+2", handle: "wood" },
			adds: [
				{
					part: "pixels",
					at: [0, 1],
					of: "cloth",
					rows: ["...4..4..", ".4....4..", "....4...4", "4..4...4."],
				},
			],
		},
	],
};
