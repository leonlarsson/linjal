import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FLOOR_SPIKES: IBlockRecipe = {
	id: "floor-spikes",
	name: "Spikes",
	tags: "trap floor danger game sharp",
	parts: [
		{
			part: "shape",
			of: "metal",
			shade: 3,
			points: [
				[-15, 2],
				[-12, 14],
				[-9, 2],
			],
			repeat: { times: 5, by: [6, 0] },
		},
		{
			part: "shape",
			of: "metal",
			shade: 5.6,
			points: [
				[-12, 2],
				[-12, 14],
				[-9, 2],
			],
			repeat: { times: 5, by: [6, 0] },
		},
		{ part: "box", of: "metal", shade: 2.4, size: [32, 3] },
		{
			part: "box",
			of: "metal",
			shade: 4.4,
			at: [-12, 1],
			size: [1, 1],
			repeat: { times: 5, by: [6, 0] },
		},
	],
};
