import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_FLOWERS: IBlockRecipe = {
	id: "window-flowers",
	name: "Window with flowers",
	tags: "house flower box geranium planter",
	floats: true,
	parts: [
		{ part: "block", block: "window-dark", at: [0, 3] },
		{
			part: "crown",
			of: "leaf",
			leaf: 1,
			at: [0, 6],
			size: [16, 6],
			fruit: { of: "bloom", count: 7, shade: 5, size: 2 },
		},
		{ part: "box", texture: "planks", shade: 3.6, at: [0, 0], size: [16, 4] },
	],
};
