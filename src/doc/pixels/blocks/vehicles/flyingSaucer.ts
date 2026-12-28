import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FLYING_SAUCER: IBlockRecipe = {
	id: "flying-saucer",
	name: "Flying saucer",
	tags: "ufo alien space ship",
	outline: 0.5,
	floats: true,
	bobs: 1,
	lamp: { at: [0, 2], reach: 34 },
	parts: [
		{ part: "ball", of: "sky", shade: 5, at: [0, 14], size: [20, 21], keeps: "top" },
		{
			part: "pixels",
			of: "leaf",
			shade: 4.4,
			at: [0, 13],
			rows: ["..444..", ".44444.", "4444444", "4004004", "4004004", ".44444.", "..444.."],
		},
		{ part: "bar", of: "sky", shade: 7, from: [6, 17], to: [4, 22] },
		{ part: "ball", of: "metal", shade: 2.6, at: [0, 6], size: [20, 8] },
		{ part: "ball", of: "metal", shade: 4.4, at: [0, 10], size: [46, 11] },
		{ part: "ball", of: "metal", shade: 5.4, at: [0, 13], size: [26, 5] },
		{
			part: "ball",
			of: "light",
			shade: 6,
			glows: true,
			at: [-16, 9.5],
			size: [3, 3],
			repeat: { times: 5, by: [8, 0] },
		},
		{ part: "ball", of: "leaf", shade: 6, glows: true, at: [0, 3], size: [8, 3] },
	],
};
