import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { HAIRS, hair, legs, shirt, skin } from "./creatureParts";

export const ANGLER: IBlockRecipe = {
	id: "angler",
	name: "Person fishing",
	tags: "people fisher fisherman rod lake sitting",
	outline: 0.7,
	picks: { hair: HAIRS, top: "light|leaf|cloth|brick" },
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [6, 7], to: [30, 25], thick: 1 },
		{ part: "bar", of: "sky", shade: 6, from: [30, 25], to: [30, 3] },
		{
			part: "pixels",
			at: [30, 0],
			rows: [".r.", "rrr", "www", ".w."],
			key: { r: ["bloom", 3], w: ["stone", 7] },
		},
		{ part: "tube", of: "metal", shade: 4, at: [-11, 0], size: [6, 6], top: 8, isOpen: true },
		{ part: "ring", of: "metal", shade: 5, at: [-11, 6], size: [8, 8], from: 0, to: 180 },
		shirt("$top", 4),
		legs("earth", 3),
		{
			part: "pixels",
			of: "metal",
			shade: 2,
			rows: ["..444..444..", "..444..444..", ".4444..4444."],
		},
		skin,
		{ part: "bar", of: "$top", from: [4, 11], to: [8, 8], thick: 3, thin: 2 },
		{ part: "ball", of: "skin", shade: 4, at: [8, 8.5], size: [3, 3] },
		hair,
		{
			part: "pixels",
			of: "leaf",
			shade: 3,
			at: [0, 18],
			rows: ["....444444....", "...44444444...", "...33333333...", ".444444444444."],
		},
	],
};
