import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { WINDOW_PANE } from "#/doc/pixels/blocks/building/windowPane";

export const WINDOW_DARK: IBlockRecipe = {
	id: "window-dark",
	name: "Dark window",
	tags: "house glass day pane",
	floats: true,
	parts: [
		{ part: "box", of: "wood", shade: 3, size: [12, 15] },
		...WINDOW_PANE,
		{ part: "box", of: "wood", shade: 3, at: [0, 3], size: [2, 10], isFlat: true },
		{ part: "box", of: "wood", shade: 3, at: [0, 8], size: [8, 1], isFlat: true },
		{ part: "box", of: "wood", shade: 5, size: [14, 2] },
	],
};
