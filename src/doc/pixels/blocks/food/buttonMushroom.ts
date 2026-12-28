import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BUTTON_MUSHROOM: IBlockRecipe = {
	id: "button-mushroom",
	name: "Button mushroom",
	tags: "vegetable champignon food",
	outline: 1.2,
	parts: [
		{ part: "tube", of: "sand", shade: 4.6, size: [5, 7], top: 6 },
		{ part: "box", of: "wood", shade: 2.6, at: [0, 6], size: [12, 2] },
		{ part: "ball", of: "sand", shade: 5, at: [0, 7], size: [15, 13], keeps: "top" },
	],
};
