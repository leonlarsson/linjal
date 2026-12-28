import { type IBlockRecipe } from "#/doc/pixels/block/recipe";
import { WINDOW_PANE } from "#/doc/pixels/blocks/building/windowPane";

export const WINDOW_SHUTTERED: IBlockRecipe = {
	id: "window-shuttered",
	name: "Shuttered window",
	tags: "house shutters french cottage",
	floats: true,
	picks: { paint: "cloth|leaf|brick|water" },
	parts: [
		{ part: "box", of: "wood", shade: 4.8, at: [0, 1], size: [10, 14] },
		...WINDOW_PANE,
		{ part: "box", of: "wood", shade: 5, at: [0, 3], size: [2, 10], isFlat: true },
		{ part: "box", of: "wood", shade: 5, at: [0, 8], size: [8, 1], isFlat: true },
		{ part: "box", of: "$paint", shade: 3.6, at: [-8, 1], size: [6, 14], isMirrored: true },
		{
			part: "box",
			of: "$paint",
			shade: 2.4,
			at: [-8, 3],
			size: [4, 1],
			isFlat: true,
			repeat: { times: 5, by: [0, 2] },
			isMirrored: true,
		},
		{ part: "box", of: "wood", shade: 5.4, size: [12, 2] },
	],
};
