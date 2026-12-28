import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WATERMELON_SLICE: IBlockRecipe = {
	id: "watermelon-slice",
	name: "Watermelon slice",
	tags: "fruit melon summer",
	outline: 1,
	parts: [
		{ part: "ball", of: "leaf", shade: 3.6, at: [0, 10], size: [20, 20], keeps: "bottom" },
		{ part: "ball", of: "sky", shade: 6, at: [0, 10], size: [17, 17], keeps: "bottom" },
		{ part: "ball", of: "bloom", shade: 4.6, at: [0, 10], size: [15, 15], keeps: "bottom" },
		{
			part: "pixels",
			at: [0, 5],
			of: "metal",
			rows: [".0..0...0.", "...........", "...0..0..."],
		},
	],
};
