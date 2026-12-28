import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHEST_OPEN: IBlockRecipe = {
	id: "chest-open",
	name: "Open chest",
	tags: "treasure loot gold coins gems pirate",
	outline: 1,
	lamp: { at: [0, 13], reach: 22 },
	parts: [
		{ part: "box", of: "wood", shade: 1, at: [0, 9], size: [22, 11] },
		{ part: "tube", of: "wood", shade: 4, at: [0, 17], size: [24, 5], top: 20 },
		{ part: "box", of: "light", shade: 3.6, at: [-10, 9], size: [2, 12], isMirrored: true },
		{
			part: "ball",
			of: "light",
			shade: 4,
			texture: { layout: { kind: "scales", size: [4, 2] }, joint: 1.2, vary: 0.8, relief: 0.6 },
			at: [0, 8],
			size: [18, 13],
			keeps: "top",
		},
		{ part: "ball", of: "bloom", shade: 4.6, at: [-4, 12], size: [4, 4] },
		{ part: "ball", of: "leaf", shade: 4.6, at: [4, 11], size: [4, 3] },
		{
			part: "pixels",
			at: [1, 14],
			rows: ["..w..", ".www.", "..w.."],
			key: { w: ["light", 7, true] },
		},
		{ part: "box", texture: "planks", size: [22, 9] },
		{ part: "box", of: "light", shade: 3.6, at: [-9, 0], size: [3, 9], isMirrored: true },
		{ part: "box", of: "light", shade: 4.2, at: [0, 8], size: [22, 2] },
		{ part: "box", of: "light", shade: 5, at: [0, 5], size: [6, 4] },
	],
};
