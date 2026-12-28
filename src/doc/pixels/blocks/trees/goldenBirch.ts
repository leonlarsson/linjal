import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GOLDEN_BIRCH: IBlockRecipe = {
	id: "golden-birch",
	name: "Golden aspen",
	tags: "autumn fall yellow birch tree",
	sways: 2,
	parts: [
		{ part: "crown", of: "light", shade: 1.4, at: [0, 30], size: [18, 24], leaf: 1 },
		{ part: "tube", of: "stone", shade: 5.4, at: [-1, 0], size: [3, 30], top: 2, lean: -4 },
		{ part: "tube", of: "stone", shade: 5.4, at: [2, 0], size: [3, 34], top: 2, lean: 3 },
		{
			part: "pixels",
			at: [
				[-1, 2],
				[3, 22],
			],
			of: "metal",
			rows: ["11"],
			repeat: { times: 7, by: [0, 0] },
		},
		{ part: "crown", of: "light", shade: 3.6, at: [-4, 34], size: [15, 16], leaf: 1 },
		{ part: "crown", of: "light", shade: 3.8, at: [5, 32], size: [13, [17, 21]], leaf: 1 },
	],
};
