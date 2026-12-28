import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GEM_CLUSTER: IBlockRecipe = {
	id: "gem-cluster",
	name: "Gem cluster",
	tags: "crystal amethyst quartz purple pink",
	outline: 0.6,
	picks: { gem: "cloth|cloth|bloom|sky" },
	parts: [
		{
			part: "shape",
			of: "$gem",
			shade: 1.6,
			points: [
				[-3, 1],
				[-10, 7],
				[-10, 12],
				[-6, 10],
				[0, 1],
			],
		},
		{
			part: "shape",
			of: "$gem",
			shade: 2.8,
			points: [
				[-6, 6],
				[-10, 12],
				[-6, 10],
				[0, 1],
				[-3, 1],
			],
		},
		{
			part: "shape",
			of: "$gem",
			shade: 2,
			points: [
				[1, 1],
				[5, 11],
				[10, 14],
				[10, 9],
				[5, 1],
			],
		},
		{
			part: "shape",
			of: "$gem",
			shade: 4,
			points: [
				[4, 1],
				[8, 9],
				[10, 14],
				[11, 8],
				[7, 1],
			],
		},
		{
			part: "shape",
			of: "$gem",
			shade: 2,
			points: [
				[-4, 1],
				[-4, 14],
				[0, 19],
				[0, 1],
			],
		},
		{
			part: "shape",
			of: "$gem",
			shade: 3.6,
			points: [
				[-1, 1],
				[-1, 13],
				[0, 19],
				[4, 14],
				[4, 1],
			],
		},
		{
			part: "shape",
			of: "$gem",
			shade: 5.4,
			points: [
				[2, 2],
				[2, 13],
				[4, 14],
				[4, 2],
			],
		},
		{ part: "rock", at: [0, -1], size: [19, 5] },
	],
};
