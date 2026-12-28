import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GOLD_STAR: IBlockRecipe = {
	id: "gold-star",
	name: "Gold star",
	tags: "gold favorite score",
	outline: 1.4,
	parts: [
		{
			part: "pixels",
			of: "light",
			rows: [
				".......5.......",
				"......455......",
				"......456......",
				".....44566.....",
				".....44566.....",
				"444444455666666",
				".4444445577666.",
				"..34444557766..",
				"...344455566...",
				"...344455556...",
				"..34444455556..",
				"..3444334555 5.",
				".34433...35555.",
				".333.......555.",
			],
		},
	],
};
