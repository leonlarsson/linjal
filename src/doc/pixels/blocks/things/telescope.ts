import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TELESCOPE: IBlockRecipe = {
	id: "telescope",
	name: "Spyglass",
	tags: "telescope pirate look far",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "light", shade: 4, from: [-8, 2], to: [-3, 6], thick: 4 },
		{ part: "bar", of: "wood", shade: 3.6, from: [-4, 5], to: [2, 10], thick: 6 },
		{ part: "bar", of: "light", shade: 4, from: [1, 9], to: [3, 11], thick: 8 },
		{ part: "bar", of: "wood", shade: 3.4, from: [3, 11], to: [8, 15], thick: 8 },
		{ part: "bar", of: "light", shade: 4.4, from: [8, 15], to: [9, 16], thick: 9 },
	],
};
