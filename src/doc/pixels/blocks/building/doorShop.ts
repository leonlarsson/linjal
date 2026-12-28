import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DOOR_SHOP: IBlockRecipe = {
	id: "door-shop",
	name: "Shop door",
	tags: "glass store open sign",
	picks: { paint: "leaf|cloth|brick|wood" },
	parts: [
		{ part: "box", of: "$paint", shade: 3, size: [14, 24] },
		{ part: "box", of: "light", shade: 4.6, glows: true, at: [0, 6], size: [8, 11] },
		{ part: "box", of: "light", shade: 5.4, glows: true, at: [0, 19], size: [10, 3] },
		{
			part: "shape",
			of: "sky",
			shade: 6.6,
			points: [
				[-4, 13],
				[0, 17],
				[2, 17],
				[-4, 11],
			],
		},
		{ part: "box", of: "$paint", shade: 4.4, at: [0, 2], size: [8, 3] },
		{
			part: "pixels",
			at: [0, 9],
			rows: ["..2..", ".2.2.", "66666", "62226", "66666"],
			key: { 6: ["sky", 6], 2: ["brick", 3] },
		},
		{ part: "box", of: "light", shade: 6, at: [5, 8], size: [1, 4], isFlat: true },
		{ part: "box", of: "stone", shade: 5, size: [16, 1] },
	],
};
