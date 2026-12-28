import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PYRAMID: IBlockRecipe = {
	id: "pyramid",
	name: "Pyramid",
	tags: "egypt desert tomb pharaoh ancient",
	parts: [
		{
			part: "shape",
			texture: "sandstone",
			of: "sand",
			shade: 4,
			points: [
				[-40, 0],
				[6, 50],
				[16, 0],
			],
			faces: [-0.5, 0],
		},
		{
			part: "shape",
			of: "sand",
			shade: 4,
			texture: { layout: { kind: "rows", heights: [4], widths: [9] }, joint: 1.1, vary: 0.7 },
			points: [
				[-40, 0],
				[6, 50],
				[12, 0],
			],
			faces: [0.2, -0.1],
		},
		{
			part: "shape",
			of: "sand",
			shade: 4,
			texture: { layout: { kind: "rows", heights: [4], widths: [7] }, joint: 1, vary: 0.5 },
			points: [
				[12, 0],
				[6, 50],
				[40, 0],
			],
			faces: [-0.5, 0],
		},
		{
			part: "shape",
			of: "light",
			shade: 4.6,
			points: [
				[0, 43],
				[6, 50],
				[11, 43],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 1.4,
			points: [
				[-10, 0],
				[-10, 7],
				[-8, 9],
				[-4, 9],
				[-2, 7],
				[-2, 0],
			],
		},
		{ part: "box", of: "sand", shade: 5.6, at: [-6, 9], size: [12, 2] },
	],
};
