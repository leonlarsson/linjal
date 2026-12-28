import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const IRON_ORE: IBlockRecipe = {
	id: "iron-ore",
	name: "Iron vein",
	tags: "ore mine rust mineral rock",
	outline: 0.6,
	parts: [
		{ part: "rock", shade: 3.4, size: [23, 19] },
		{
			part: "pixels",
			at: [0, 2],
			of: "skin",
			shade: 4.4,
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
