import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const THRONE: IBlockRecipe = {
	id: "throne",
	name: "Throne",
	tags: "king queen royal chair seat",
	outline: 0.8,
	picks: { cloth: "bloom|cloth|brick" },
	parts: [
		{ part: "box", of: "light", shade: 3.6, at: [0, 4], size: [22, 32], round: 2 },
		{
			part: "shape",
			of: "light",
			shade: 4,
			points: [
				[-11, 34],
				[0, 43],
				[11, 34],
			],
		},
		{
			part: "box",
			of: "$cloth",
			shade: 3.6,
			texture: "quilted",
			at: [0, 14],
			size: [16, 20],
			round: 2,
		},
		{ part: "ball", of: "$cloth", shade: 5, at: [0, 37], size: [4, 4] },
		{ part: "ball", of: "light", shade: 5.4, at: [-10, 37], size: [4, 4], isMirrored: true },
		{ part: "box", of: "$cloth", shade: 4.6, at: [0, 11], size: [20, 5], round: 2 },
		{ part: "box", of: "light", shade: 4, at: [0, 7], size: [22, 4] },
		{ part: "tube", of: "light", shade: 4, at: [-12, 4], size: [4, 15], isMirrored: true },
		{ part: "ball", of: "light", shade: 5.2, at: [-12, 19], size: [6, 5], isMirrored: true },
		{ part: "box", of: "stone", shade: 4.6, size: [36, 4] },
		{ part: "box", of: "$cloth", shade: 3.6, at: [0, 0], size: [14, 8] },
		{
			part: "box",
			of: "light",
			shade: 5,
			at: [-6.5, 0],
			size: [1, 8],
			isFlat: true,
			isMirrored: true,
		},
	],
};
