import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COFFIN: IBlockRecipe = {
	id: "coffin",
	name: "Coffin",
	tags: "vampire casket halloween dead burial",
	outline: 0.8,
	parts: [
		{
			part: "shape",
			of: "wood",
			shade: 2,
			points: [
				[-7, 0],
				[-11, 24],
				[-6, 36],
				[6, 36],
				[11, 24],
				[7, 0],
			],
		},
		{
			part: "shape",
			of: "wood",
			texture: "boards",
			shade: 3.8,
			points: [
				[-5, 2],
				[-9, 24],
				[-5, 34],
				[5, 34],
				[9, 24],
				[5, 2],
			],
		},
		{ part: "box", of: "light", shade: 4.6, at: [0, 13], size: [2, 16] },
		{ part: "box", of: "light", shade: 4.6, at: [0, 22], size: [10, 2] },
		{ part: "box", of: "metal", shade: 4.4, at: [-8, 24], size: [1, 1], isMirrored: true },
		{ part: "box", of: "metal", shade: 4.4, at: [-5, 3], size: [1, 1], isMirrored: true },
	],
};
