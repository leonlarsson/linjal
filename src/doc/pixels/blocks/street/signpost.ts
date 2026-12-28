import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SIGNPOST: IBlockRecipe = {
	id: "signpost",
	name: "Signpost",
	tags: "direction way arrows crossroads wood",
	outline: 0.8,
	parts: [
		{ part: "tube", of: "wood", shade: 3, size: [3, 30] },
		{
			part: "shape",
			of: "wood",
			shade: 4.6,
			texture: "planks",
			points: [
				[-3, 27],
				[12, 27],
				[16, 24],
				[12, 21],
				[-3, 21],
			],
		},
		{
			part: "shape",
			of: "wood",
			shade: 4,
			texture: "planks",
			points: [
				[3, 19],
				[-11, 19],
				[-15, 16],
				[-11, 13],
				[3, 13],
			],
		},
		{ part: "bar", of: "wood", shade: 2, from: [0, 24], to: [10, 24] },
		{ part: "bar", of: "wood", shade: 2, from: [-10, 16], to: [-1, 16] },
		{ part: "puff", of: "leaf", shade: 3.4, size: [9, 3] },
	],
};
