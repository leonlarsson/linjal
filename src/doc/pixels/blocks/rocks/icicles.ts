import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ICICLES: IBlockRecipe = {
	id: "icicles",
	name: "Icicles",
	tags: "winter ice hanging roof cold",
	floats: true,
	parts: [
		{
			part: "tube",
			of: "sky",
			shade: 4,
			at: [-13, [6, 10]],
			size: [0, 13],
			top: 5,
			repeat: { times: 6, by: [5.4, 0] },
		},
		{
			part: "tube",
			of: "sky",
			shade: 5.4,
			at: [-10, [0, 5]],
			size: [0, 19],
			top: 6,
			repeat: { times: 4, by: [7, 0] },
		},
		{ part: "box", of: "sky", shade: 6, at: [0, 20], size: [34, 7], round: 3 },
		{
			part: "ball",
			of: "sky",
			shade: 6,
			at: [-11, [18, 20]],
			size: [9, 6],
			repeat: { times: 4, by: [7.4, 0] },
		},
	],
};
