import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ARROW: IBlockRecipe = {
	id: "arrow",
	name: "Arrow",
	tags: "archer shot weapon",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "wood", shade: 5.4, from: [-6, 2], to: [6, 14], thick: 1.6 },
		{
			part: "pixels",
			at: [5, 11],
			of: "metal",
			rows: ["..5566", ".45667", "..4566", "...456", "....4."],
		},
		{
			part: "pixels",
			at: [-6, 0],
			of: "bloom",
			rows: ["...5..", "..55..", ".55...", "55..44", "5..444", "..444.", ".44..."],
		},
	],
};
