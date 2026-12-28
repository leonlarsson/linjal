import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHERRY_TREE: IBlockRecipe = {
	id: "cherry-tree",
	name: "Cherry blossom",
	tags: "sakura pink spring tree",
	sways: 1,
	parts: [
		{ part: "crown", of: "bloom", shade: 3.6, at: [0, 27], size: [34, 18], leaf: 1 },
		{ part: "twigs", of: "wood", shade: 2.4, height: 30, thick: 5, spread: 0.6, forks: 4 },
		{
			part: "crown",
			of: "bloom",
			shade: 5.2,
			at: [[-11, -9], 25],
			size: [[17, 20], 14],
			leaf: 1,
		},
		{
			part: "crown",
			of: "bloom",
			shade: 5.2,
			at: [[9, 12], 27],
			size: [[17, 20], 14],
			leaf: 1,
		},
		{
			part: "crown",
			of: "bloom",
			shade: 5.6,
			at: [[-3, 3], 33],
			size: [[20, 24], 14],
			leaf: 1,
		},
		{
			part: "pixels",
			of: "bloom",
			at: [
				[-18, 18],
				[0, 16],
			],
			rows: ["6"],
			repeat: { times: 6, by: [0, 0] },
		},
	],
};
