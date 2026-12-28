import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SNOW_HEAP: IBlockRecipe = {
	id: "snow-heap",
	name: "Snow heap",
	tags: "winter pile drift white",
	parts: [
		{
			part: "puff",
			of: "sky",
			shade: 6,
			size: [
				[26, 34],
				[11, 14],
			],
		},
		{ part: "ball", of: "sky", shade: 5.6, at: [0, 0], size: [[34, 40], 10], keeps: "top" },
		{
			part: "pixels",
			of: "sky",
			at: [
				[-10, 10],
				[4, 9],
			],
			rows: ["7"],
			repeat: { times: 5, by: [0, 0] },
		},
	],
};
