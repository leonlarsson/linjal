import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MOLEHILL: IBlockRecipe = {
	id: "molehill",
	name: "Molehill",
	tags: "mole animal garden dirt",
	outline: 0.4,
	parts: [
		{ part: "ball", of: "earth", texture: "dirt", at: [0, 0], size: [29, 16], keeps: "top" },
		{ part: "ball", of: "earth", shade: 0.6, at: [0, 7], size: [15, 5] },
		{
			part: "pixels",
			at: [0, 6],
			of: "metal",
			rows: [
				"...33333...",
				"..3444443..",
				".344444443.",
				".340444043.",
				".344spp443.",
				".33sppps33.",
				".333sss333.",
				"ss3333333ss",
				"sss33333sss",
			],
			key: { "0": ["metal", 0], s: ["skin", 6], p: ["bloom", 5] },
		},
		{ part: "ball", of: "earth", shade: 4.2, at: [0, 3], size: [17, 7] },
		{
			part: "ball",
			of: "earth",
			shade: [3, 5],
			at: [[-14, 14], 1],
			size: [3, 3],
			repeat: { times: 5, by: [0, 0] },
		},
	],
};
