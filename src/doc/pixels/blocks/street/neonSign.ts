import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const NEON_SIGN: IBlockRecipe = {
	id: "neon-sign",
	name: "Neon sign",
	tags: "light night bar open arrow glow city",
	lamp: { at: [0, 14], reach: 34 },
	picks: { tube: "bloom|water|leaf", arrow: "light|bloom" },
	parts: [
		{ part: "box", of: "metal", shade: 1, size: [34, 25], round: 3 },
		{
			part: "ring",
			of: "$arrow",
			shade: 5,
			glows: true,
			at: [0, 12.5],
			size: [32, 23],
			thick: 1,
		},
		{
			part: "pixels",
			of: "$tube",
			shade: 4.6,
			glows: true,
			at: [0, 11],
			rows: [
				"444.444.444.4..4",
				"4.4.4.4.4...44.4",
				"4.4.444.44..4.44",
				"4.4.4...4...4..4",
				"444.4...444.4..4",
			],
		},
		{
			part: "pixels",
			of: "$arrow",
			shade: 5,
			glows: true,
			at: [0, 4],
			rows: ["......4..", "444444444", "......4.."],
		},
	],
};
