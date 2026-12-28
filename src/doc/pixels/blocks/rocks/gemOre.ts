import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GEM_ORE: IBlockRecipe = {
	id: "gem-ore",
	name: "Gem vein",
	tags: "ore mine ruby diamond emerald jewel rock",
	outline: 0.6,
	picks: { hue: "bloom|cloth|leaf" },
	parts: [
		{ part: "rock", shade: 3, size: [23, 19] },
		{
			part: "pixels",
			at: [0, 2],
			of: "$hue",
			rows: [
				".....667.......",
				"....45766......",
				"....34556...67.",
				".....345...4576",
				"......4....3455",
				".67.........34.",
				"4576..667......",
				"3455.45766.....",
				".34..34556.....",
				"......345......",
				".......4...67..",
				"...........34..",
			],
		},
	],
};
