import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STAFF: IBlockRecipe = {
	id: "staff",
	name: "Staff",
	tags: "wizard magic cane orb",
	outline: 1,
	lamp: { at: [0, 23], reach: 26 },
	picks: { orb: "water|bloom|leaf" },
	parts: [
		{ part: "bar", of: "wood", shade: 4.2, from: [0, 0], to: [0, 19], thick: 2 },
		{
			part: "ring",
			of: "wood",
			shade: 4.4,
			at: [0, 23],
			size: [13, 13],
			thick: 2,
			from: 130,
			to: 400,
		},
		{ part: "box", of: "light", shade: 4.6, at: [0, 14], size: [4, 2] },
		{ part: "ball", of: "$orb", shade: 5, at: [0, 24], size: [7, 7], glows: true },
		{ part: "pixels", at: [1, 25], of: "stone", glows: true, rows: ["77", ".7"] },
	],
};
