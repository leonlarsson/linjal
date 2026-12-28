import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_FLAT: IBlockRecipe = {
	id: "roof-flat",
	name: "Flat roof",
	tags: "house top city parapet cornice",
	floats: true,
	parts: [
		{ part: "box", of: "stone", shade: 4.4, size: [28, 5] },
		{
			part: "box",
			of: "stone",
			shade: 2.6,
			at: [-12, 1],
			size: [2, 3],
			isFlat: true,
			repeat: { times: 7, by: [4, 0] },
		},
		{ part: "box", of: "stone", shade: 5.6, at: [0, 5], size: [32, 3] },
	],
};
