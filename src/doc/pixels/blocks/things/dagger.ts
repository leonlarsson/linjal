import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DAGGER: IBlockRecipe = {
	id: "dagger",
	name: "Dagger",
	tags: "knife blade weapon",
	outline: 1.3,
	parts: [
		{
			part: "pixels",
			of: "metal",
			key: { g: ["light", 4], h: ["light", 6], w: ["cloth", 3], r: ["light", 5] },
			rows: [
				".....6.....",
				"....676....",
				"....675....",
				"....675....",
				"....675....",
				"....675....",
				"....675....",
				".g..675..h.",
				".gggggghhh.",
				"....www....",
				"....www....",
				"....www....",
				"....rrr....",
			],
		},
	],
};
