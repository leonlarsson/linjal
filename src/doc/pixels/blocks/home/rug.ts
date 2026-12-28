import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RUG: IBlockRecipe = {
	id: "rug",
	name: "Rug",
	tags: "carpet floor",
	outline: 0.6,
	picks: { wool: "brick|cloth|leaf" },
	parts: [
		{
			part: "shape",
			of: "$wool",
			shade: 3.4,
			points: [
				[-20, 0],
				[-15, 11],
				[15, 11],
				[20, 0],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 5.4,
			points: [
				[-17, 1],
				[-13, 10],
				[13, 10],
				[17, 1],
			],
		},
		{
			part: "shape",
			of: "$wool",
			shade: 4,
			points: [
				[-15, 2],
				[-12, 9],
				[12, 9],
				[15, 2],
			],
		},
		{
			part: "pixels",
			at: [0, 3],
			of: "sand",
			rows: [
				"....6....66....6....",
				"...666..6666..666...",
				"..66666666666666666.",
				"...666..6666..666...",
				"....6....66....6....",
			],
		},
		{
			part: "pixels",
			at: [0, -1],
			of: "sand",
			rows: ["5.5.5.5.5.5.5.5.5.5.5.5.5.5.5.5.5.5.5.5."],
		},
	],
};
