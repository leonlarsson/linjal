import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HANGING_WIRES: IBlockRecipe = {
	id: "hanging-wires",
	name: "Hanging wires",
	tags: "electric cable telephone line birds pole",
	floats: true,
	parts: [
		{ part: "bar", of: "metal", shade: 1.4, from: [-40, 14], to: [40, 14], sag: 7 },
		{ part: "bar", of: "metal", shade: 1.4, from: [-40, 10], to: [40, 11], sag: 8 },
		{ part: "bar", of: "metal", shade: 1.4, from: [-40, 5], to: [40, 6], sag: 6 },
		{
			part: "pixels",
			of: "metal",
			shade: 1,
			at: [[-14, -8], 7],
			rows: ["...44.", "..4445", ".4444.", "4444..", "4..4.."],
		},
		{
			part: "pixels",
			of: "metal",
			shade: 1,
			at: [[4, 9], 7],
			rows: [".44...", "5444..", ".4444.", "..4444", "..4..4"],
		},
	],
};
