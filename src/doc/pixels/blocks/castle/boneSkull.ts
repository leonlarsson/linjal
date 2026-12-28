import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BONE_SKULL: IBlockRecipe = {
	id: "bone-skull",
	name: "Skull",
	tags: "bone dead head skeleton halloween",
	outline: 1,
	parts: [
		{
			part: "pixels",
			of: "stone",
			rows: [
				".555566.",
				"55555666",
				"55555566",
				"51155116",
				"50055006",
				"51155115",
				".550055.",
				"..5555..",
				"..5.55..",
				"..4.45..",
			],
		},
	],
};
