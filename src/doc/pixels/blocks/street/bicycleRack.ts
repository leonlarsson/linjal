import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BICYCLE_RACK: IBlockRecipe = {
	id: "bicycle-rack",
	name: "Bicycle rack",
	tags: "bike stand parking",
	outline: 0.4,
	parts: [
		{
			part: "ring",
			of: "metal",
			shade: 3,
			at: [-15, 8],
			size: [8, 12],
			from: 0,
			to: 180,
			repeat: { times: 5, by: [7.5, 0] },
		},
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [-19, 0],
			to: [-19, 8],
			repeat: { times: 6, by: [7.5, 0] },
		},
		{ part: "box", of: "metal", shade: 2.4, size: [44, 2] },
		{ part: "block", block: "bicycle", at: [2, 0] },
	],
};
