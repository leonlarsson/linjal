import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DOOR_ARCHED: IBlockRecipe = {
	id: "door-arched",
	name: "Arched door",
	tags: "round top wood iron medieval",
	parts: [
		{ part: "box", texture: "stone-blocks", shade: 5, size: [18, 13] },
		{ part: "ball", of: "stone", shade: 5, at: [0, 13], size: [18, 18], keeps: "top" },
		{ part: "box", texture: "boards", size: [12, 13], isFlat: true },
		{ part: "ball", texture: "boards", at: [0, 13], size: [12, 12], keeps: "top" },
		{
			part: "box",
			of: "metal",
			shade: 2,
			at: [-2, 4],
			size: [8, 1],
			isFlat: true,
			repeat: { times: 2, by: [0, 8] },
		},
		{ part: "box", of: "light", shade: 6, at: [4, 7], size: [2, 2] },
	],
};
