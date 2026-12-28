import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ICEBERG: IBlockRecipe = {
	id: "iceberg",
	name: "Iceberg",
	tags: "sea arctic frozen ice floating cold",
	bobs: 1,
	parts: [
		{
			part: "shape",
			of: "sky",
			shade: 4,
			points: [
				[-26, 5],
				[-20, 18],
				[-13, 22],
				[-7, 35],
				[-1, 40],
				[0, 5],
			],
			faces: [-0.4, 0],
		},
		{
			part: "shape",
			of: "sky",
			shade: 5.6,
			points: [
				[-6, 5],
				[-9, 20],
				[-1, 40],
				[6, 34],
				[10, 22],
				[17, 19],
				[26, 5],
			],
			faces: [0.4, -0.1],
		},
		{
			part: "shape",
			of: "sky",
			shade: 3.6,
			points: [
				[4, 5],
				[8, 14],
				[11, 22],
				[13, 13],
				[10, 5],
			],
		},
		{
			part: "shape",
			of: "sky",
			shade: 2.8,
			points: [
				[-18, 5],
				[-15, 12],
				[-12, 21],
				[-9, 12],
				[-10, 5],
			],
		},
		{ part: "box", of: "water", texture: "water", size: [62, 6], round: 3, isFlat: true },
		{
			part: "pixels",
			of: "sky",
			at: [0, 5],
			rows: ["..77777...7777777777....777777777...7777777...777.."],
		},
	],
};
