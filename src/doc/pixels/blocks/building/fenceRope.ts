import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FENCE_ROPE: IBlockRecipe = {
	id: "fence-rope",
	name: "Rope fence",
	tags: "barrier posts pier beach",
	parts: [
		{
			part: "bar",
			of: "sand",
			shade: 3.6,
			from: [-15, 5],
			to: [0, 5],
			sag: 3,
			thick: 1.5,
			repeat: { times: 2, by: [15, 0] },
		},
		{
			part: "bar",
			of: "sand",
			shade: 4.4,
			from: [-15, 10],
			to: [0, 10],
			sag: 3,
			thick: 1.5,
			repeat: { times: 2, by: [15, 0] },
		},
		{
			part: "tube",
			of: "wood",
			shade: 3.6,
			at: [-15, 0],
			size: [4, 13],
			repeat: { times: 3, by: [15, 0] },
		},
		{
			part: "box",
			of: "sand",
			shade: 5,
			at: [-15, 9],
			size: [5, 2],
			repeat: { times: 3, by: [15, 0] },
		},
	],
};
