import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LADDER: IBlockRecipe = {
	id: "ladder",
	name: "Ladder",
	tags: "climb rungs wood",
	outline: 0.8,
	parts: [
		{
			part: "box",
			of: "wood",
			shade: 4.6,
			at: [0, 3],
			size: [8, 2],
			repeat: { times: 7, by: [0, 5] },
		},
		{ part: "tube", of: "wood", shade: 3.8, at: [-5, 0], size: [2, 38], isMirrored: true },
	],
};
