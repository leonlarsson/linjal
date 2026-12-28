import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COAL_ORE: IBlockRecipe = {
	id: "coal-ore",
	name: "Coal vein",
	tags: "ore mine black mineral rock",
	outline: 0.6,
	parts: [
		{ part: "rock", shade: 4.2, size: [23, 19] },
		{
			part: "pixels",
			at: [0, 2],
			of: "metal",
			shade: 1,
			rows: [
				"......46.......",
				".....4565......",
				".....3454...46.",
				"......33...4565",
				".46........3454",
				"4565....46..33.",
				"34544..4565....",
				".3343..34554...",
				"........334....",
				"...46..........",
				"...343......46.",
				"............34.",
			],
		},
	],
};
