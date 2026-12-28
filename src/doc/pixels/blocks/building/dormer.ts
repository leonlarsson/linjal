import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DORMER: IBlockRecipe = {
	id: "dormer",
	name: "Dormer",
	tags: "roof window attic house",
	floats: true,
	picks: { tile: "brick|cloth|wood" },
	parts: [
		{ part: "box", of: "sand", shade: 5.4, size: [14, 11] },
		{ part: "block", block: "window-small", at: [0, 2] },
		{
			part: "shape",
			of: "sand",
			shade: 5.2,
			points: [
				[-7, 11],
				[0, 17],
				[7, 11],
			],
		},
		{ part: "bar", of: "$tile", shade: 3.6, from: [-9, 9], to: [0, 18], thick: 3 },
		{ part: "bar", of: "$tile", shade: 4.8, from: [9, 9], to: [0, 18], thick: 3 },
		{ part: "box", of: "$tile", shade: 5, at: [0, 18], size: [2, 2] },
	],
};
