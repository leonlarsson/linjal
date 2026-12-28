import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TALL_MUSHROOM: IBlockRecipe = {
	id: "tall-mushroom",
	name: "Giant mushroom",
	tags: "huge fungus fantasy tall",
	parts: [
		{
			part: "tube",
			of: "sand",
			shade: 5,
			texture: { layout: { kind: "plain" }, grain: [1, 9, 1] },
			size: [12, 30],
			top: 6,
			lean: [-3, 3],
		},
		{ part: "ball", of: "bloom", shade: 1.6, at: [0, 28], size: [40, 8] },
		{ part: "ball", of: "sand", shade: 3.4, at: [0, 28], size: [32, 5] },
		{ part: "ball", of: "bloom", shade: 3.6, at: [0, 29], size: [42, 34], keeps: "top" },
		{ part: "ball", of: "bloom", shade: 6, at: [2, 39], size: [9, 7] },
		{ part: "ball", of: "bloom", shade: 6, at: [-11, 34], size: [7, 6] },
		{ part: "ball", of: "bloom", shade: 6, at: [14, 33], size: [6, 5] },
		{ part: "ball", of: "bloom", shade: 6, at: [1, 31], size: [5, 3] },
		{
			part: "ring",
			of: "sand",
			shade: 5.6,
			at: [0, 21],
			size: [11, 4],
			thick: 1.4,
			from: 180,
			to: 360,
		},
	],
};
