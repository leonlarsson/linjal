import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLAYING_CARD: IBlockRecipe = {
	id: "playing-card",
	name: "Playing card",
	tags: "game ace hearts poker",
	outline: 1.2,
	parts: [
		{ part: "box", of: "metal", shade: 3, at: [-1, 1], size: [13, 18], round: 1, isFlat: true },
		{
			part: "box",
			of: "stone",
			shade: 6.8,
			at: [1, 0],
			size: [13, 18],
			round: 1,
			isFlat: true,
		},
		{
			part: "pixels",
			at: [1, 2],
			of: "bloom",
			rows: [
				".4.......",
				"444......",
				"4.4......",
				".........",
				"..33.44..",
				".3444555.",
				".3444555.",
				".3344455.",
				"..34445..",
				"...344...",
				"....3....",
				"......4.4",
				"......444",
				".......4.",
			],
		},
	],
};
