import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHEST_SHUT: IBlockRecipe = {
	id: "chest-shut",
	name: "Treasure chest",
	tags: "box loot gold pirate closed locked",
	outline: 1,
	parts: [
		{ part: "box", texture: "planks", size: [22, 9] },
		{
			part: "tube",
			of: "wood",
			shade: 4.4,
			at: [0, 9],
			size: [22, 7],
			top: 20,
			texture: { layout: { kind: "rows", heights: [3], widths: [30] }, joint: 1.2 },
		},
		{ part: "box", of: "light", shade: 3.6, at: [-9, 0], size: [3, 16], isMirrored: true },
		{ part: "box", of: "light", shade: 3.6, at: [0, 8], size: [22, 2] },
		{ part: "box", of: "light", shade: 5, at: [0, 5], size: [6, 6] },
		{ part: "box", of: "wood", shade: 0, at: [0, 6], size: [2, 3], isFlat: true },
	],
};
