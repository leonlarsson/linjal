import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const AIRSHIP: IBlockRecipe = {
	id: "airship",
	name: "Airship",
	tags: "zeppelin blimp fly sky flight",
	outline: 0.4,
	floats: true,
	bobs: 1,
	picks: { hull: "sand|stone|metal|brick", trim: "brick|cloth|light" },
	parts: [
		{
			part: "shape",
			of: "$trim",
			points: [
				[-27, 24],
				[-40, 37],
				[-33, 38],
				[-18, 29],
			],
		},
		{
			part: "shape",
			of: "$trim",
			shade: 3,
			points: [
				[-27, 20],
				[-40, 7],
				[-33, 6],
				[-18, 15],
			],
		},
		{ part: "ball", of: "$hull", shade: 4.6, at: [0, 22], size: [78, 27] },
		{ part: "ball", of: "$hull", shade: 5.2, at: [0, 24], size: [74, 11] },
		{ part: "ball", of: "$hull", shade: 4.2, at: [0, 20], size: [74, 9] },
		{
			part: "shape",
			of: "$trim",
			points: [
				[-24, 20],
				[-38, 21],
				[-38, 24],
				[-24, 25],
			],
		},
		{ part: "ball", of: "$trim", at: [32, 22], size: [15, 16], keeps: "right" },
		{ part: "bar", of: "metal", shade: 2.4, from: [-9, 5], to: [-10, 10], isMirrored: true },
		{ part: "box", of: "wood", shade: 4, at: [1, 0], size: [28, 8], round: 2 },
		{
			part: "box",
			of: "light",
			shade: 6,
			glows: true,
			at: [-7, 3],
			size: [3, 3],
			repeat: { times: 4, by: [5.5, 0] },
		},
		{ part: "box", of: "metal", shade: 4, at: [-14, 0], size: [1, 9] },
	],
};
