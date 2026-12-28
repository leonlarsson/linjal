import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const JUNGLE_TREE: IBlockRecipe = {
	id: "jungle-tree",
	name: "Jungle tree",
	tags: "rainforest tropical vines tall",
	parts: [
		{
			part: "shape",
			of: "wood",
			shade: 2.6,
			points: [
				[-12, 0],
				[-4, 14],
				[4, 14],
				[12, 0],
				[5, 2],
				[0, 0],
				[-5, 2],
			],
		},
		{ part: "tube", of: "wood", shade: 3.6, texture: "bark", size: [9, 46], top: 6 },
		{ part: "crown", of: "leaf", shade: 3.4, at: [-10, 46], size: [28, 15], leaf: 3 },
		{ part: "crown", of: "leaf", shade: 4, at: [9, 50], size: [32, 18], leaf: 3 },
		{ part: "crown", of: "leaf", shade: 4, at: [8, 30], size: [13, 8], leaf: 3 },
		{ part: "bar", of: "leaf", shade: 2.8, from: [-17, 44], to: [-18, [20, 28]], thick: 1 },
		{ part: "bar", of: "leaf", shade: 3.6, from: [-13, 42], to: [-4, 34], thick: 1, sag: 8 },
		{ part: "bar", of: "leaf", shade: 3.6, from: [18, 44], to: [18, [16, 24]], thick: 1 },
		{ part: "bar", of: "leaf", shade: 4.6, from: [14, 44], to: [14, [24, 30]], thick: 1 },
	],
};
