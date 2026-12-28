import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PICKAXE: IBlockRecipe = {
	id: "pickaxe",
	name: "Pickaxe",
	tags: "mine dig tool",
	outline: 1.2,
	parts: [
		{ part: "bar", of: "wood", shade: 4.4, from: [-8, 0], to: [4, 12], thick: 3 },
		{
			part: "ring",
			of: "metal",
			shade: 4.6,
			at: [-6, 2],
			size: [30, 30],
			thick: 3.4,
			from: 2,
			to: 88,
		},
		{
			part: "pixels",
			at: [4, 10],
			of: "metal",
			rows: ["..33.", ".3553", "35553", ".353.", "..3.."],
		},
	],
};
