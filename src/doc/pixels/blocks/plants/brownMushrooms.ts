import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BROWN_MUSHROOMS: IBlockRecipe = {
	id: "brown-mushrooms",
	name: "Brown mushrooms",
	tags: "fungus forest boletus forage",
	outline: 0.6,
	parts: [
		{ part: "tube", of: "sand", shade: 5, at: [-2, 0], size: [7, 9], top: 4 },
		{ part: "ball", of: "wood", shade: 3.8, at: [-1.5, 8], size: [17, 13], keeps: "top" },
		{ part: "box", of: "wood", shade: 2, at: [-2, 7], size: [13, 1] },
		{ part: "tube", of: "sand", shade: 5.2, at: [7, 0], size: [5, 5], top: 3 },
		{ part: "ball", of: "wood", shade: 4.4, at: [7.5, 4], size: [11, 9], keeps: "top" },
		{ part: "box", of: "wood", shade: 2, at: [7, 3], size: [7, 1] },
		{ part: "pixels", of: "leaf", at: [-6, 0], rows: ["5..3", "45.4", "3455"] },
	],
};
