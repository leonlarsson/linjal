import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HAND_CART: IBlockRecipe = {
	id: "hand-cart",
	name: "Cart",
	tags: "wagon wood farm hay wheels",
	outline: 0.5,
	parts: [
		{ part: "puff", of: "sand", texture: "thatch", shade: 5, at: [-3, 14], size: [27, 13] },
		{ part: "bar", of: "wood", shade: 3.6, from: [12, 11], to: [28, 7], thick: 2 },
		{
			part: "shape",
			texture: "planks",
			of: "wood",
			shade: 4.4,
			points: [
				[-20, 18],
				[14, 18],
				[12, 9],
				[-17, 9],
			],
		},
		{ part: "bar", of: "wood", shade: 5, from: [-20, 18], to: [14, 18], thick: 2 },
		{ part: "bar", of: "wood", shade: 3, from: [-10, 7], to: [4, 7] },
		{ part: "bar", of: "wood", shade: 3, from: [-3, 1], to: [-3, 14] },
		{ part: "bar", of: "wood", shade: 3, from: [-8, 3], to: [2, 12] },
		{ part: "bar", of: "wood", shade: 3, from: [-8, 12], to: [2, 3] },
		{ part: "ring", of: "wood", shade: 3.4, at: [-3, 7.5], size: [15, 15], thick: 2 },
		{ part: "ball", of: "metal", shade: 4, at: [-3, 7.5], size: [4, 4] },
	],
};
