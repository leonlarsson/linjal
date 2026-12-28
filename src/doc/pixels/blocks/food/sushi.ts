import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SUSHI: IBlockRecipe = {
	id: "sushi",
	name: "Sushi",
	tags: "salmon rice roll japanese",
	outline: 1,
	parts: [
		{ part: "box", of: "stone", shade: 6.6, at: [-7, 0], size: [14, 6], round: 2 },
		{ part: "box", of: "light", shade: 1.6, at: [-7, 5], size: [16, 5], round: 2 },
		{
			part: "pixels",
			at: [-7, 6],
			of: "light",
			rows: ["...5..5..5..", "..5..5..5...", ".5..5..5...."],
		},
		{ part: "box", of: "metal", shade: 0.6, at: [-7, 0], size: [3, 10] },
		{ part: "tube", of: "metal", shade: 0.8, at: [8, 0], size: [12, 8] },
		{ part: "ball", of: "stone", shade: 6.6, at: [8, 8], size: [12, 6] },
		{ part: "ball", of: "brick", shade: 4.4, at: [8, 8], size: [4, 2] },
	],
};
