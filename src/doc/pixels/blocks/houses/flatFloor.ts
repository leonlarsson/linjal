import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FLAT_FLOOR: IBlockRecipe = {
	id: "flat-floor",
	name: "Apartment floor",
	tags: "balcony windows storey",
	floats: true,
	parts: [
		{ part: "block", block: "window-tall", at: [-17, 1], repeat: { times: 2, by: [34, 0] } },
		{ part: "block", block: "window-tall", at: [-7, 1], repeat: { times: 2, by: [14, 0] } },
		{
			part: "box",
			of: "stone",
			shade: 5.4,
			at: [-7, 0],
			size: [12, 1],
			isFlat: true,
			repeat: { times: 2, by: [14, 0] },
		},
		{
			part: "box",
			of: "metal",
			shade: 1.6,
			at: [-12, 1],
			size: [1, 4],
			isFlat: true,
			repeat: { times: 6, by: [2, 0] },
		},
		{
			part: "box",
			of: "metal",
			shade: 1.6,
			at: [2, 1],
			size: [1, 4],
			isFlat: true,
			repeat: { times: 6, by: [2, 0] },
		},
		{
			part: "box",
			of: "metal",
			shade: 2.4,
			at: [-7, 5],
			size: [12, 1],
			isFlat: true,
			repeat: { times: 2, by: [14, 0] },
		},
	],
};
