import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOT_DOG: IBlockRecipe = {
	id: "hot-dog",
	name: "Hot dog",
	tags: "sausage mustard fast food",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "wood", shade: 5, from: [-7, 6], to: [7, 6], thick: 7 },
		{ part: "bar", of: "brick", shade: 3.4, from: [-9, 6], to: [9, 6], thick: 4 },
		{ part: "bar", of: "wood", shade: 5, from: [-7, 3], to: [7, 3], thick: 5 },
		{ part: "pixels", at: [0, 6], of: "light", rows: [".66..66..66..66.", "6..66..66..66..6"] },
	],
};
