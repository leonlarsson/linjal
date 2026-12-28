import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const APPLE: IBlockRecipe = {
	id: "apple",
	name: "Apple",
	tags: "fruit red green",
	outline: 1.3,
	picks: { skin: "bloom|bloom|bloom|leaf" },
	parts: [
		{ part: "ball", of: "$skin", at: [0, 6], size: [14, 12] },
		{
			part: "pixels",
			at: [0, 9],
			of: "$skin",
			key: { w: ["wood", 2], g: ["pine", 4], h: ["leaf", 6] },
			rows: ["....ghh.", "..w.gghh", "..w..gg.", "11w11...", ".222...."],
		},
		{ part: "pixels", at: [4, 7], of: "stone", rows: ["77", ".7"] },
	],
};
