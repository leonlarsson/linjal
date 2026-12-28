import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COMET: IBlockRecipe = {
	id: "comet",
	name: "Comet",
	tags: "sky night space tail ice",
	floats: true,
	lamp: { at: [-18, 6], reach: 36 },
	parts: [
		{
			part: "shape",
			of: "water",
			shade: 3,
			glows: true,
			points: [
				[-20, -1],
				[-14, 14],
				[30, 27],
				[12, 17],
				[32, 19],
				[10, 11],
				[24, 10],
			],
		},
		{
			part: "shape",
			of: "water",
			shade: 5,
			glows: true,
			points: [
				[-19, 1],
				[-15, 12],
				[20, 20],
				[4, 13],
				[18, 13],
			],
		},
		{ part: "ball", of: "water", shade: 5.4, glows: true, at: [-17, 6], size: [14, 14] },
		{ part: "ball", of: "sky", shade: 7, glows: true, at: [-17, 6], size: [9, 9] },
	],
};
