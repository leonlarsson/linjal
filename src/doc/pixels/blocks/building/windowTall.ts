import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_TALL: IBlockRecipe = {
	id: "window-tall",
	name: "Sash window",
	tags: "house pane city",
	floats: true,
	parts: [
		{
			part: "pixels",
			rows: [
				"666666",
				"6dddd6",
				"6dadd6",
				"6addd6",
				"666666",
				"6ddad6",
				"6dadd6",
				"6dddd6",
				"555555",
			],
			key: { 6: ["stone", 6], 5: ["stone", 5], d: ["water", 2], a: ["water", 4] },
		},
		{
			part: "pixels",
			chance: 0.45,
			at: [0, 1],
			rows: ["llll", "llll", "mllm", "....", "mmmm", "mmmm", "mmmm"],
			key: { l: ["light", 6, true], m: ["light", 5, true] },
		},
	],
};
