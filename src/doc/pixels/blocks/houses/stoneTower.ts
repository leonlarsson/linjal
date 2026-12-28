import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STONE_TOWER: IBlockRecipe = {
	id: "stone-tower",
	name: "Stone tower",
	tags: "watchtower castle fort round lookout",
	outline: 0.4,
	parts: [
		{ part: "bar", of: "wood", shade: 3, from: [0.5, 48], to: [0.5, 64] },
		{
			part: "shape",
			of: "bloom|cloth|leaf",
			points: [
				[1, 64],
				[13, 60],
				[1, 56],
			],
		},
		{ part: "tube", texture: "ashlar", size: [26, 42], top: 21 },
		{ part: "tube", of: "stone", shade: 3, at: [0, 41], size: [21, 3], top: 28 },
		{ part: "tube", texture: "stone-blocks", shade: 4.4, at: [0, 44], size: [28, 5] },
		{
			part: "tube",
			texture: "stone-blocks",
			shade: 4.8,
			at: [-12, 49],
			size: [4, 4],
			repeat: { times: 4, by: [8, 0] },
		},
		{
			part: "pixels",
			at: [0, 24],
			rows: [".55.", "5005", "5005", "5005", "5005", "5005"],
			repeat: { times: 2, by: [0, 10] },
		},
		{ part: "box", of: "stone", shade: 5, size: [12, 9] },
		{ part: "ball", of: "stone", shade: 5, at: [0, 9], size: [12, 12], keeps: "top" },
		{ part: "box", texture: "boards", shade: 3.4, size: [8, 9], isFlat: true },
		{ part: "ball", texture: "boards", shade: 3.4, at: [0, 9], size: [8, 8], keeps: "top" },
		{ part: "box", of: "light", shade: 5, at: [2, 5], size: [1, 2], isFlat: true },
		{ part: "crown", of: "leaf", leaf: 1, at: [-11, 10], size: [7, 20] },
	],
};
