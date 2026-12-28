import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BURGER: IBlockRecipe = {
	id: "burger",
	name: "Burger",
	tags: "hamburger fast food",
	outline: 1.1,
	parts: [
		{ part: "box", of: "wood", shade: 4.6, size: [17, 4], round: 2 },
		{ part: "box", of: "earth", shade: 2.4, at: [0, 4], size: [18, 3], round: 1 },
		{
			part: "pixels",
			at: [0, 5],
			of: "light",
			rows: ["5555555555555555", "..555...5555....", "...5.....55....."],
		},
		{
			part: "pixels",
			at: [0, 7],
			of: "leaf",
			rows: ["455455545555455545", ".44..444..444..44."],
		},
		{ part: "box", of: "brick", shade: 4, at: [0, 9], size: [16, 1] },
		{ part: "ball", of: "wood", shade: 5, at: [0, 10], size: [18, 13], keeps: "top" },
		{ part: "pixels", at: [0, 12], of: "sand", rows: ["...7....", "7....7..", "...7...7"] },
	],
};
