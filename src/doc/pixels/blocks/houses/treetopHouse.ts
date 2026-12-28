import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TREETOP_HOUSE: IBlockRecipe = {
	id: "treetop-house",
	name: "Treetop house",
	tags: "fort kids den wood hideout",
	parts: [
		{ part: "tube", of: "wood", texture: "bark", shade: 3.2, size: [12, 26], top: 8 },
		{ part: "bar", of: "wood", shade: 3, from: [0, 18], to: [-18, 34], thick: 4, thin: 2 },
		{ part: "bar", of: "wood", shade: 3, from: [0, 18], to: [18, 32], thick: 4, thin: 2 },
		{
			part: "crown",
			of: "leaf",
			at: [0, 46],
			size: [
				[50, 56],
				[30, 34],
			],
		},
		{ part: "box", texture: "boards", shade: 4.2, at: [0, 27], size: [24, 14] },
		{
			part: "shape",
			of: "brick",
			texture: "shingles",
			points: [
				[-16, 39],
				[0, 51],
				[16, 39],
			],
			faces: [0, -0.3],
		},
		{ part: "box", of: "wood", shade: 2, at: [0, 39], size: [30, 1], isFlat: true },
		{
			part: "pixels",
			of: "wood",
			at: [-6, 27],
			rows: [".222.", "20002", "20002", "20002", "20002", "20002", "20002", "20002"],
		},
		{ part: "block", block: "window-small", at: [5, 30] },
		{ part: "box", texture: "planks", shade: 4.8, at: [0, 24], size: [34, 3] },
		{
			part: "bar",
			of: "wood",
			shade: 2.4,
			from: [-13, 24],
			to: [-4, 15],
			thick: 2,
			isMirrored: true,
		},
		{
			part: "box",
			of: "wood",
			shade: 4.6,
			at: [-10, 2],
			size: [6, 1],
			repeat: { times: 6, by: [0, 4] },
		},
		{
			part: "tube",
			of: "sand",
			shade: 4,
			at: [-13, 0],
			size: [1, 24],
			repeat: { times: 2, by: [6, 0] },
		},
		{ part: "crown", of: "leaf", at: [-20, 36], size: [18, 14], isMirrored: true },
		{ part: "crown", of: "leaf", at: [2, 57], size: [26, 13] },
	],
};
