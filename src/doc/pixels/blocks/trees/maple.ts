import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MAPLE: IBlockRecipe = {
	id: "maple",
	name: "Autumn maple",
	tags: "tree fall orange red yellow leaves",
	sways: 1,
	picks: { fall: "brick|brick|light" },
	parts: [
		{
			part: "tube",
			of: "wood",
			shade: 2.6,
			texture: "bark",
			size: [6, 18],
			top: 4,
			lean: [-2, 2],
		},
		{
			part: "crown",
			of: "$fall",
			shade: 4,
			at: [0, 27],
			size: [[32, 36], 24],
			leaf: 3,
			fruit: { of: "light", count: 9, shade: 3 },
		},
		{
			part: "crown",
			of: "$fall",
			shade: 4.8,
			at: [
				[3, 6],
				[31, 33],
			],
			size: [[20, 24], 14],
			leaf: 3,
		},
		{
			part: "pixels",
			of: "$fall",
			at: [
				[-17, 17],
				[-1, 1],
			],
			rows: ["45"],
			repeat: { times: 7, by: [0, 0] },
		},
	],
};
