import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_SMALL: IBlockRecipe = {
	id: "window-small",
	name: "Small window",
	tags: "house pane cottage",
	floats: true,
	parts: [
		{
			part: "pixels",
			rows: ["22222", "2d2d2", "2a2d2", "22222", "2d2a2", "2d2d2", "55555"],
			key: { 2: ["wood", 2], 5: ["wood", 5], d: ["water", 2], a: ["water", 4] },
		},
		{
			part: "pixels",
			chance: 0.6,
			at: [0, 1],
			rows: [".l.l.", ".l.l.", ".....", ".m.m.", ".m.m."],
			key: { l: ["light", 6, true], m: ["light", 4, true] },
		},
	],
};
