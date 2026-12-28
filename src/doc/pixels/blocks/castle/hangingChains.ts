import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HANGING_CHAINS: IBlockRecipe = {
	id: "hanging-chains",
	name: "Chains",
	tags: "shackles manacles dungeon iron prison",
	floats: true,
	swings: 2,
	parts: [
		{
			part: "pixels",
			of: "metal",
			at: [-6, 5],
			rows: [".44.", "4..3", "4..3", ".33.", ".22.", ".22."],
			repeat: { times: [3, 5], by: [0, 6] },
		},
		{
			part: "pixels",
			of: "metal",
			at: [6, 5],
			rows: [".44.", "4..3", "4..3", ".33.", ".22.", ".22."],
			repeat: { times: [4, 5], by: [0, 6] },
		},
		{
			part: "ring",
			of: "metal",
			shade: 3.4,
			at: [-6, 2],
			size: [8, 7],
			thick: 2,
			isMirrored: true,
		},
	],
};
