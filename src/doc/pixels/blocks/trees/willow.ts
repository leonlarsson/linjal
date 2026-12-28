import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WILLOW: IBlockRecipe = {
	id: "willow",
	name: "Willow",
	tags: "tree weeping river",
	sways: 2,
	parts: [
		{
			part: "bar",
			of: "leaf",
			shade: [1.6, 2.6],
			from: [-17, 28],
			to: [-18, [6, 14]],
			thick: 1.6,
			repeat: { times: 18, by: [2, 0] },
		},
		{
			part: "tube",
			of: "wood",
			shade: 3.2,
			texture: "bark",
			size: [8, 24],
			top: 5,
			lean: [-3, 3],
		},
		{ part: "crown", of: "leaf", shade: 4.4, at: [0, 31], size: [[36, 40], 19] },
		{
			part: "bar",
			of: "leaf",
			shade: [3, 4.6],
			from: [-18, [24, 30]],
			to: [-20, [4, 15]],
			thick: [1, 2],
			thin: 1,
			repeat: { times: 5, by: [2.6, 0] },
		},
		{
			part: "bar",
			of: "leaf",
			shade: [4, 5.6],
			from: [18, [24, 30]],
			to: [20, [4, 15]],
			thick: [1, 2],
			thin: 1,
			repeat: { times: 5, by: [-2.6, 0] },
		},
		{
			part: "bar",
			of: "leaf",
			shade: [3.4, 5.4],
			from: [
				[-8, 8],
				[26, 30],
			],
			to: [
				[-9, 9],
				[17, 22],
			],
			thick: 1,
			repeat: { times: 7, by: [0, 0] },
		},
	],
};
