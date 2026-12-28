import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SARCOPHAGUS: IBlockRecipe = {
	id: "sarcophagus",
	name: "Sarcophagus",
	tags: "tomb coffin crypt mummy burial stone",
	outline: 0.6,
	parts: [
		{ part: "box", of: "stone", shade: 3.8, at: [0, 2], size: [44, 11] },
		{
			part: "box",
			of: "stone",
			shade: 2.4,
			at: [-15, 4],
			size: [8, 7],
			isFlat: true,
			repeat: { times: 4, by: [10, 0] },
		},
		{
			part: "pixels",
			of: "stone",
			at: [-15, 4],
			rows: ["..4..", "..4..", "44444", "..4..", "..4..", "..4.."],
			repeat: { times: 4, by: [10, 0] },
		},
		{ part: "box", of: "stone", shade: 4.6, size: [48, 3] },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 13], size: [48, 3], faces: [0, -0.2] },
		{ part: "ball", of: "stone", shade: 5, at: [-16, 18], size: [8, 7] },
		{
			part: "shape",
			of: "stone",
			shade: 4.6,
			points: [
				[-13, 16],
				[-11, 21],
				[-2, 22],
				[14, 19],
				[16, 21],
				[18, 21],
				[19, 16],
			],
			faces: [0, -0.3],
		},
		{ part: "bar", of: "stone", shade: 6, from: [-8, 21], to: [9, 20], thick: 2 },
		{ part: "box", of: "stone", shade: 6, at: [-6, 19], size: [2, 5] },
		{ part: "box", of: "stone", shade: 3.6, at: [-17, 16], size: [10, 1] },
	],
};
