import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BASKET: IBlockRecipe = {
	id: "basket",
	name: "Basket",
	tags: "wicker picnic apples carry",
	outline: 0.9,
	parts: [
		{
			part: "ring",
			of: "wood",
			shade: 3.8,
			at: [0, 9],
			size: [16, 18],
			thick: 2,
			from: 0,
			to: 180,
		},
		{ part: "ball", of: "bloom", shade: 4, at: [-4, 10], size: [6, 6] },
		{ part: "ball", of: "bloom", shade: 4.4, at: [4, 10], size: [6, 6] },
		{ part: "ball", of: "leaf", shade: 4.8, at: [0, 11], size: [6, 6] },
		{ part: "tube", texture: "wicker", of: "wood", shade: 4.2, size: [14, 9], top: 19 },
		{ part: "box", of: "wood", shade: 5, at: [0, 8], size: [20, 2] },
	],
};
