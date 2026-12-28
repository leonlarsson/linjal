import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FOOD_CART: IBlockRecipe = {
	id: "food-cart",
	name: "Food cart",
	tags: "hot dog street vendor snack umbrella ice cream",
	outline: 0.6,
	picks: { paint: "bloom|cloth|leaf|light" },
	parts: [
		{ part: "tube", of: "metal", shade: 4, at: [-2, 17], size: [2, 19] },
		{
			part: "ball",
			of: "$paint",
			texture: "striped",
			at: [-2, 31],
			size: [36, 17],
			keeps: "top",
		},
		{ part: "box", of: "$paint", shade: 4, at: [0, 5], size: [28, 12], round: 1 },
		{ part: "box", of: "stone", shade: 6.4, at: [0, 8], size: [28, 3] },
		{ part: "box", of: "metal", shade: 5, at: [0, 17], size: [30, 2], faces: [0, -0.4] },
		{ part: "bar", of: "metal", shade: 4, from: [14, 15], to: [20, 18], thick: 1 },
		{ part: "bar", of: "metal", shade: 3, from: [12, 0], to: [12, 5], thick: 2 },
		{ part: "ring", of: "metal", shade: 2, at: [-7, 6], size: [13, 13], thick: 2 },
		{ part: "bar", of: "metal", shade: 4, from: [-12, 6], to: [-2, 6] },
		{ part: "bar", of: "metal", shade: 4, from: [-7, 1], to: [-7, 11] },
		{ part: "tube", of: "metal", shade: 4, at: [6, 19], size: [9, 4] },
		{ part: "puff", of: "sky", shade: 6, at: [6, 24], size: [6, 4] },
		{ part: "tube", of: "bloom", shade: 4, at: [-9, 19], size: [2, 4], top: 1 },
		{ part: "tube", of: "light", shade: 4, at: [-12, 19], size: [2, 4], top: 1 },
	],
};
