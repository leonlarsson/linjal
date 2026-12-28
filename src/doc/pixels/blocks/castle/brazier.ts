import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BRAZIER: IBlockRecipe = {
	id: "brazier",
	name: "Brazier",
	tags: "fire coals bowl light flame temple",
	outline: 0.4,
	lamp: { at: [0, 18], reach: 42 },
	parts: [
		{ part: "flame", at: [0, 14], size: [14, 16] },
		{
			part: "bar",
			of: "metal",
			shade: 2.4,
			from: [-3, 9],
			to: [-7, 0],
			thick: 2,
			isMirrored: true,
		},
		{ part: "tube", of: "metal", shade: 3, size: [2, 10] },
		{ part: "ball", of: "metal", shade: 3, at: [0, 14], size: [18, 14], keeps: "bottom" },
		{ part: "box", of: "metal", shade: 4.6, at: [0, 13], size: [20, 2] },
		{
			part: "box",
			of: "light",
			shade: 4,
			glows: true,
			at: [-3, 14],
			size: [2, 1],
			repeat: { times: 3, by: [3, 0] },
		},
		{ part: "box", of: "metal", shade: 2.4, at: [0, 4], size: [10, 1] },
	],
};
