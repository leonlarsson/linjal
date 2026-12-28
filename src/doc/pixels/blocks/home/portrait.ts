import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PORTRAIT: IBlockRecipe = {
	id: "portrait",
	name: "Portrait",
	tags: "art frame person painting",
	outline: 1,
	floats: true,
	picks: { hair: "wood|metal|light|brick" },
	parts: [
		{ part: "ball", of: "light", shade: 3.8, at: [0, 12], size: [20, 24] },
		{ part: "ball", of: "pine", shade: 2, at: [0, 12], size: [16, 20] },
		{
			part: "ball",
			of: "cloth|brick|leaf",
			shade: 3.8,
			at: [0, 3],
			size: [14, 12],
			keeps: "top",
		},
		{ part: "ball", of: "$hair", shade: 2.4, at: [0, 14], size: [10, 12] },
		{
			part: "pixels",
			at: [0, 8],
			of: "skin",
			key: { e: ["metal", 0], m: ["bloom", 3], w: ["stone", 7] },
			rows: ["..55..", ".5555.", "5e55e6", "555566", ".5mm6.", "..44..", ".w44w."],
		},
	],
};
