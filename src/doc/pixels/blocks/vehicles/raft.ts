import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RAFT: IBlockRecipe = {
	id: "raft",
	name: "Raft",
	tags: "logs sail castaway river water boat",
	outline: 0.4,
	bobs: 1,
	parts: [
		{ part: "bar", of: "wood", shade: 3.6, from: [0, 4], to: [0, 34], thick: 2 },
		{ part: "bar", of: "wood", shade: 3.6, from: [-11, 31], to: [11, 31], thick: 1 },
		{
			part: "shape",
			of: "sand",
			shade: 5.6,
			points: [
				[-11, 31],
				[11, 31],
				[13, 14],
				[6, 12],
				[0, 14],
				[-7, 12],
				[-12, 14],
			],
		},
		{ part: "box", of: "brick", shade: 4.4, at: [5, 19], size: [6, 6], isFlat: true },
		{ part: "bar", of: "sand", shade: 4, from: [-7, 14], to: [-8, 30] },
		{ part: "box", texture: "logs", shade: 4.4, size: [38, 6], round: 1 },
		{ part: "ball", of: "sand", shade: 5, at: [-18, 3], size: [5, 5], isMirrored: true },
		{
			part: "bar",
			of: "sand",
			shade: 5.4,
			from: [-10, 0],
			to: [-10, 6],
			thick: 2,
			isMirrored: true,
		},
	],
};
