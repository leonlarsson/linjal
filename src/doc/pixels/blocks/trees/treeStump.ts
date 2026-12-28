import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TREE_STUMP: IBlockRecipe = {
	id: "tree-stump",
	name: "Tree stump",
	tags: "cut wood rings dead",
	outline: 0.4,
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 2.4,
			from: [6, 3],
			to: [[10, 12], 0],
			thick: 4,
			thin: 2,
			isMirrored: true,
		},
		{ part: "tube", of: "wood", shade: 2.6, texture: "bark", size: [17, 9], top: 15 },
		{
			part: "pixels",
			of: "wood",
			at: [0, 7],
			rows: [
				"....6666666....",
				"..66644444666..",
				".6644666664466.",
				".6646644466466.",
				".6644666664466.",
				"..56644444665..",
				"....5555555....",
			],
		},
		{ part: "pixels", at: [[-6, 5], 0], of: "leaf", rows: [".5..", "45.5", "3545"] },
	],
};
