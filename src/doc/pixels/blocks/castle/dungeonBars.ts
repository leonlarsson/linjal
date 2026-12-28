import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DUNGEON_BARS: IBlockRecipe = {
	id: "dungeon-bars",
	name: "Prison bars",
	tags: "cell jail cage iron grate",
	parts: [
		{
			part: "tube",
			of: "metal",
			shade: 3,
			at: [-15, 0],
			size: [2, 36],
			repeat: { times: 7, by: [5, 0] },
		},
		{
			part: "box",
			of: "metal",
			shade: 2.4,
			at: [0, 9],
			size: [34, 2],
			repeat: { times: 2, by: [0, 16] },
		},
		{
			part: "box",
			of: "metal",
			shade: 5,
			at: [-15, 10],
			size: [1, 1],
			repeat: { times: 7, by: [5, 0] },
		},
		{ part: "box", texture: "stone-blocks", at: [0, 0], size: [38, 4] },
		{ part: "box", texture: "stone-blocks", at: [0, 34], size: [38, 4] },
		{ part: "box", of: "metal", shade: 3.4, at: [6, 14], size: [6, 7] },
		{ part: "box", of: "metal", shade: 0, at: [6, 16], size: [1, 3], isFlat: true },
	],
};
