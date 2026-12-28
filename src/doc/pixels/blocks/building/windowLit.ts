import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_LIT: IBlockRecipe = {
	id: "window-lit",
	name: "Lit window",
	tags: "house glow evening warm",
	floats: true,
	lamp: { at: [0, 8], reach: 20 },
	parts: [
		{ part: "box", of: "wood", shade: 3, size: [12, 15] },
		{ part: "box", of: "light", shade: 5, glows: true, at: [0, 3], size: [8, 10] },
		{ part: "box", of: "light", shade: 6.6, glows: true, at: [0, 6], size: [6, 6] },
		{ part: "box", of: "wood", shade: 3, at: [0, 3], size: [2, 10], isFlat: true },
		{ part: "box", of: "wood", shade: 3, at: [0, 8], size: [8, 1], isFlat: true },
		{ part: "box", of: "wood", shade: 5, size: [14, 2] },
	],
};
