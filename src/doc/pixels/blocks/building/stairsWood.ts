import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STAIRS_WOOD: IBlockRecipe = {
	id: "stairs-wood",
	name: "Wooden stairs",
	tags: "steps climb up handrail",
	outline: 0.6,
	parts: [
		{ part: "bar", of: "wood", shade: 3, from: [-14, 1], to: [13, 22], thick: 3 },
		{
			part: "box",
			of: "wood",
			shade: 5,
			at: [-12.5, 3],
			size: [7, 2],
			repeat: { times: 6, by: [5, 4] },
		},
		{
			part: "tube",
			of: "wood",
			shade: 3.6,
			at: [-14, 5],
			size: [2, 11],
			repeat: { times: 6, by: [5, 4] },
		},
		{ part: "bar", of: "wood", shade: 4.6, from: [-16, 15], to: [14, 38], thick: 2.4 },
	],
};
