import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FRUIT_BOWL: IBlockRecipe = {
	id: "fruit-bowl",
	name: "Fruit bowl",
	tags: "apples oranges",
	about: "A wide bowl with a pink, an orange and a green fruit in it.",
	outline: 0.8,
	picks: { dish: "cloth|wood|stone+1" },
	parts: [
		{ part: "ball", of: "bloom", shade: 4, at: [-4, 6], size: [6, 6] },
		{ part: "ball", of: "brick+1", shade: 4.6, at: [1, 7], size: [6, 6] },
		{ part: "ball", of: "leaf", shade: 4.6, at: [5, 6], size: [5, 5] },
		{ part: "tube", of: "$dish", shade: 4, size: [7, 5], top: 15 },
		{ part: "box", of: "$dish", shade: 5, at: [0, 4], size: [16, 1] },
	],
};
