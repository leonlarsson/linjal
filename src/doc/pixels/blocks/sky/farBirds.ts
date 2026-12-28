import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FAR_BIRDS: IBlockRecipe = {
	id: "far-birds",
	name: "Birds far off",
	tags: "sky flock gulls distant flying",
	floats: true,
	bobs: 1,
	parts: [
		{
			part: "pixels",
			of: "metal",
			shade: 2,
			at: [0, [10, 13]],
			rows: [".44...44.", "4..4.4..4", "....4...."],
		},
		{
			part: "pixels",
			of: "metal",
			shade: 2,
			at: [-14, [4, 8]],
			rows: ["44...44", "..4.4..", "...4..."],
		},
		{
			part: "pixels",
			of: "metal",
			shade: 2.6,
			at: [13, [16, 21]],
			rows: [".4...4.", "4.4.4.4", "...4..."],
		},
		{
			part: "pixels",
			of: "metal",
			shade: 2.6,
			at: [12, [2, 5]],
			rows: ["4...4", ".4.4.", "..4.."],
		},
		{ part: "pixels", of: "metal", shade: 3, at: [-9, [18, 22]], rows: ["44.44", "..4.."] },
	],
};
