import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LILY_PADS: IBlockRecipe = {
	id: "lily-pads",
	name: "Lily pads",
	tags: "lotus pond water flower",
	bobs: 1,
	parts: [
		{
			part: "pixels",
			of: "leaf",
			rows: [
				"...................4555555..",
				".........45566...4555555555.",
				"......345555.66..355555545..",
				"...4555555..5566..33444433..",
				".45554555.4555556...........",
				".34555545555455555..........",
				"..33445555555555443.........",
				"....33333444444333..........",
			],
		},
		{
			part: "pixels",
			of: "bloom",
			at: [-5, 5],
			rows: ["....6....", "..6.66.6.", "5.566656.", "555666556", ".45ll5555", "..44554.."],
			key: { l: ["light", 5] },
		},
	],
};
