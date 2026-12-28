import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SUBMARINE: IBlockRecipe = {
	id: "submarine",
	name: "Submarine",
	tags: "sea underwater periscope yellow deep",
	outline: 0.6,
	bobs: 1,
	picks: { paint: "light|light|metal|water" },
	parts: [
		{ part: "bar", of: "metal", shade: 3, from: [3, 26], to: [3, 35], thick: 2 },
		{ part: "bar", of: "metal", shade: 3, from: [3, 35], to: [7, 35], thick: 2 },
		{ part: "box", of: "$paint", at: [0, 18], size: [15, 9], round: 2 },
		{
			part: "shape",
			of: "$paint",
			shade: 3,
			points: [
				[-23, 10],
				[-31, 20],
				[-26, 20],
				[-17, 13],
			],
		},
		{
			part: "shape",
			of: "$paint",
			shade: 3,
			points: [
				[-23, 10],
				[-31, 0],
				[-26, 0],
				[-17, 7],
			],
		},
		{ part: "box", of: "metal", shade: 3, at: [-27, 9], size: [5, 2] },
		{ part: "ball", of: "$paint", at: [0, 10], size: [54, 20] },
		{ part: "bar", of: "$paint", shade: 2.6, from: [-9, 1], to: [-9, 19] },
		{
			part: "ball",
			of: "metal",
			shade: 3,
			at: [-2, 11],
			size: [8, 8],
			repeat: { times: 3, by: [10, 0] },
		},
		{
			part: "ball",
			of: "sky",
			shade: 5.4,
			at: [-2, 11],
			size: [5, 5],
			repeat: { times: 3, by: [10, 0] },
		},
		{ part: "box", of: "light", shade: 5, at: [-30, 6], size: [2, 9], round: 1 },
	],
};
