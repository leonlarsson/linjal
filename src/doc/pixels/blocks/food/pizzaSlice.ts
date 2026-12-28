import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PIZZA_SLICE: IBlockRecipe = {
	id: "pizza-slice",
	name: "Pizza slice",
	tags: "pepperoni cheese",
	outline: 1.1,
	parts: [
		{
			part: "shape",
			of: "light",
			shade: 5,
			points: [
				[-8, 14],
				[8, 14],
				[1, 0],
				[-1, 0],
			],
		},
		{ part: "bar", of: "wood", shade: 4.6, from: [-8, 15], to: [8, 15], thick: 4 },
		{ part: "ball", of: "brick", shade: 3.4, at: [-2.5, 10.5], size: [5, 5] },
		{ part: "ball", of: "brick", shade: 3.4, at: [3.5, 8.5], size: [5, 5] },
		{ part: "ball", of: "brick", shade: 3.4, at: [0, 5], size: [4, 4] },
		{ part: "pixels", at: [0, 6], of: "leaf", rows: ["...4", "4..."] },
	],
};
