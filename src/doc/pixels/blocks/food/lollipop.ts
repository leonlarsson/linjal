import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LOLLIPOP: IBlockRecipe = {
	id: "lollipop",
	name: "Lollipop",
	tags: "candy swirl sweet",
	outline: 1.1,
	picks: { swirl: "bloom|cloth|leaf" },
	parts: [
		{ part: "box", of: "sand", shade: 6, size: [2, 12] },
		{ part: "ball", of: "$swirl", shade: 4.2, at: [0, 15], size: [14, 14] },
		{
			part: "pixels",
			at: [0, 10],
			of: "sky",
			rows: [
				"...6666...",
				".66....66.",
				".6......6.",
				"6...66...6",
				"6..6..6..6",
				"6..6.....6",
				".6.6...66.",
				".6..666...",
				"..6.......",
			],
		},
	],
};
