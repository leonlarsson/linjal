import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GOLD_CROWN: IBlockRecipe = {
	id: "gold-crown",
	name: "Crown",
	tags: "king queen royal gold",
	outline: 1.2,
	parts: [
		{
			part: "pixels",
			of: "light",
			key: { r: ["bloom", 4], s: ["bloom", 6], b: ["cloth", 4], c: ["cloth", 6] },
			rows: [
				"......rs......",
				"......rr......",
				"5.....45.....6",
				"44...4455...66",
				"444..4455..666",
				"44444445555666",
				"44444445555666",
				"34444445555666",
				"33333333444444",
				"34bc44rs55bc66",
				"34bb44rr55bb66",
				"33333344444444",
			],
		},
	],
};
