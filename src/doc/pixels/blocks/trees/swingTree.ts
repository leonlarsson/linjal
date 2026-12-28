import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SWING_TREE: IBlockRecipe = {
	id: "swing-tree",
	name: "Tree with a swing",
	tags: "rope play garden oak",
	parts: [
		{
			part: "tube",
			of: "wood",
			shade: 3.2,
			texture: "bark",
			at: [-9, 0],
			size: [9, 30],
			top: 6,
		},
		{ part: "bar", of: "wood", shade: 3.2, from: [-8, 25], to: [20, 30], thick: 4, thin: 2 },
		{ part: "crown", of: "leaf", shade: 3.8, at: [-9, 39], size: [36, 24], leaf: 3 },
		{ part: "crown", of: "leaf", shade: 4.2, at: [13, 38], size: [25, 16], leaf: 3 },
		{ part: "bar", of: "sand", shade: 5, from: [8, 30], to: [8, 6], thick: 1 },
		{ part: "bar", of: "sand", shade: 5, from: [15, 30], to: [15, 6], thick: 1 },
		{ part: "box", of: "brick", shade: 4.4, at: [11.5, 5], size: [11, 2] },
	],
};
