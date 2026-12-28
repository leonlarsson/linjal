import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SAILING_BOAT: IBlockRecipe = {
	id: "sailing-boat",
	name: "Sailing boat",
	tags: "sailboat yacht sea water wind",
	outline: 0.4,
	bobs: 1,
	picks: { sail: "stone|stone|brick|sand", hull: "cloth|brick|wood|leaf" },
	parts: [
		{ part: "bar", of: "wood", shade: 3.4, from: [2, 6], to: [2, 52], thick: 2 },
		{
			part: "shape",
			of: "$sail",
			shade: 6.4,
			faces: [0.2, 0],
			points: [
				[4, 49],
				[8, 37],
				[21, 13],
				[4, 13],
			],
		},
		{
			part: "shape",
			of: "$sail",
			shade: 5.4,
			faces: [-0.2, 0],
			points: [
				[1, 46],
				[1, 13],
				[-18, 13],
				[-10, 27],
			],
		},
		{ part: "bar", of: "$sail", shade: 4.4, from: [-13, 22], to: [0, 22] },
		{ part: "bar", of: "$sail", shade: 4.4, from: [-7, 33], to: [0, 33] },
		{ part: "bar", of: "wood", shade: 4, from: [-19, 12], to: [2, 12] },
		{
			part: "shape",
			of: "bloom",
			shade: 4,
			points: [
				[2, 53],
				[2, 49],
				[-6, 51],
			],
		},
		{ part: "box", of: "stone", shade: 6, at: [-6, 8], size: [13, 4] },
		{
			part: "shape",
			of: "$hull",
			points: [
				[-22, 9],
				[25, 10],
				[17, 1],
				[13, 0],
				[-16, 0],
				[-20, 3],
			],
		},
		{ part: "bar", of: "stone", shade: 7, from: [-21, 7], to: [21, 8] },
	],
};
