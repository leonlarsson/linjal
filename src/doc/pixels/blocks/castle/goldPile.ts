import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GOLD_PILE: IBlockRecipe = {
	id: "gold-pile",
	name: "Heap of gold",
	tags: "treasure coins hoard loot dragon riches",
	lamp: { at: [0, 8], reach: 20 },
	outline: 0.6,
	parts: [
		{ part: "tube", of: "metal", shade: 5, at: [-9, 4], size: [2, 13] },
		{ part: "box", of: "light", shade: 3.4, at: [-9, 13], size: [9, 2] },
		{ part: "box", of: "wood", shade: 2.4, at: [-9, 15], size: [2, 4] },
		{ part: "ball", of: "light", shade: 5, at: [-9, 20], size: [4, 4] },
		{
			part: "tube",
			of: "light",
			shade: 4.6,
			texture: { layout: { kind: "scales", size: [4, 3] }, joint: 1.3, vary: 1, relief: 0.6 },
			size: [38, 14],
			top: 3,
			bulge: 2,
		},
		{ part: "ball", of: "bloom", shade: 4.6, at: [6, 7], size: [4, 4] },
		{ part: "ball", of: "cloth", shade: 5, at: [-6, 5], size: [4, 4] },
		{
			part: "pixels",
			at: [1, 11],
			of: "light",
			rows: ["7.b.7", "56565", "54545", "33333"],
			key: { b: ["bloom", 5] },
		},
		{ part: "box", of: "light", shade: 4.6, at: [[-23, -20], 0], size: [4, 2] },
		{ part: "box", of: "light", shade: 4.6, at: [[20, 23], 0], size: [4, 2] },
	],
};
