import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const AIRPLANE: IBlockRecipe = {
	id: "airplane",
	name: "Airplane",
	tags: "plane jet fly sky flight travel",
	outline: 0.4,
	floats: true,
	picks: { mark: "cloth|brick|leaf|light" },
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 4.4,
			points: [
				[-4, 13],
				[4, 13],
				[-4, 23],
				[-9, 23],
			],
		},
		{
			part: "shape",
			of: "$mark",
			points: [
				[-36, 12],
				[-39, 28],
				[-31, 28],
				[-20, 14],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 6.2,
			points: [
				[-37, 12],
				[-28, 15],
				[26, 15],
				[34, 12],
				[37, 9],
				[33, 5],
				[24, 4],
				[-16, 4],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 4.6,
			points: [
				[-24, 6],
				[30, 6],
				[24, 4],
				[-16, 4],
			],
		},
		{ part: "box", of: "$mark", at: [0, 8], size: [62, 1], isFlat: true },
		{
			part: "box",
			of: "sky",
			shade: 3.4,
			at: [-20, 10],
			size: [2, 2],
			isFlat: true,
			repeat: { times: 11, by: [4, 0] },
		},
		{
			part: "shape",
			of: "sky",
			shade: 3.4,
			points: [
				[27, 11],
				[27, 14],
				[31, 13],
				[33, 11],
			],
		},
		{
			part: "shape",
			of: "$mark",
			shade: 3.6,
			points: [
				[-37, 13],
				[-26, 13],
				[-36, 8],
				[-42, 8],
			],
		},
		{ part: "box", of: "metal", shade: 3.4, at: [-3, 0], size: [10, 5], round: 2 },
		{
			part: "shape",
			of: "stone",
			shade: 5.4,
			points: [
				[-4, 8],
				[9, 8],
				[-10, -4],
				[-17, -4],
			],
		},
	],
};
