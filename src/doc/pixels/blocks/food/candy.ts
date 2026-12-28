import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CANDY: IBlockRecipe = {
	id: "candy",
	name: "Candy",
	tags: "sweet wrapper",
	outline: 1.2,
	picks: { wrap: "bloom|cloth|leaf|light" },
	parts: [
		{
			part: "shape",
			of: "$wrap",
			shade: 5,
			points: [
				[4, 5],
				[10, 9],
				[9, 5],
				[10, 1],
			],
			isMirrored: true,
		},
		{ part: "ball", of: "$wrap", shade: 4.2, at: [0, 5], size: [11, 10] },
		{
			part: "pixels",
			at: [0, 1],
			of: "sky",
			rows: ["...66..", "..66...", ".66...6", ".6...66", "....66.", "...66..", "...6..."],
		},
	],
};
