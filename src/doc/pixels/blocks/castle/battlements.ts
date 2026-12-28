import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BATTLEMENTS: IBlockRecipe = {
	id: "battlements",
	name: "Battlements",
	tags: "castle wall crenels merlons rampart",
	parts: [
		{ part: "box", texture: "stone-blocks", size: [48, 24], isFlat: true },
		{
			part: "box",
			texture: "stone-blocks",
			shade: 4.6,
			at: [0, 17],
			size: [48, 7],
			isFlat: true,
		},
		{
			part: "box",
			texture: "stone-blocks",
			shade: 4.6,
			at: [-18, 24],
			size: [8, 7],
			repeat: { times: 4, by: [12, 0] },
		},
		{
			part: "box",
			of: "stone",
			shade: 5.6,
			at: [-18, 31],
			size: [10, 2],
			repeat: { times: 4, by: [12, 0] },
		},
		{
			part: "box",
			of: "stone",
			shade: 0.6,
			at: [-18, 26],
			size: [1, 4],
			isFlat: true,
			repeat: { times: 4, by: [12, 0] },
		},
		{ part: "box", of: "stone", shade: 5.4, at: [0, 15], size: [48, 2] },
		{ part: "box", of: "stone", shade: 2, at: [0, 14], size: [48, 1], isFlat: true },
	],
};
