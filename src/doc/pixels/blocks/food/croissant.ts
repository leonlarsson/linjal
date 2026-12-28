import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CROISSANT: IBlockRecipe = {
	id: "croissant",
	name: "Croissant",
	tags: "bakery breakfast pastry",
	outline: 1.2,
	parts: [
		{ part: "ball", of: "light", shade: 1.6, at: [-7, 3], size: [6, 6] },
		{ part: "ball", of: "light", shade: 1.8, at: [7, 3], size: [6, 6] },
		{ part: "ball", of: "light", shade: 2, at: [-4.5, 5.5], size: [7, 9] },
		{ part: "ball", of: "light", shade: 2, at: [5, 5.5], size: [7, 9] },
		{ part: "ball", of: "light", shade: 2.4, at: [0, 7], size: [8, 10] },
	],
};
