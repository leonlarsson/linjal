import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FLOWER_BOX: IBlockRecipe = {
	id: "flower-box",
	name: "Flower box",
	tags: "window planter geranium balcony plants",
	outline: 0,
	parts: [
		{
			part: "crown",
			of: "leaf",
			leaf: 1,
			at: [0, 9],
			size: [25, 10],
			fruit: { of: "bloom", count: [9, 13], shade: 5, size: 2 },
		},
		{
			part: "fronds",
			of: "leaf",
			at: [-10, 6],
			count: 3,
			length: [6, 8],
			spread: 1.6,
			droop: 3,
			isMirrored: true,
		},
		{ part: "box", texture: "planks", size: [24, 7] },
		{ part: "box", of: "wood", shade: 5, at: [0, 5], size: [26, 2] },
	],
};
