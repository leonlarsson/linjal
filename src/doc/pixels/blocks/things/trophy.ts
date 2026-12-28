import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TROPHY: IBlockRecipe = {
	id: "trophy",
	name: "Trophy",
	tags: "cup win gold prize",
	outline: 1.1,
	parts: [
		{ part: "ring", of: "light", shade: 4, at: [-6, 13], size: [7, 8], thick: 1.6 },
		{ part: "ring", of: "light", shade: 4.6, at: [6, 13], size: [7, 8], thick: 1.6 },
		{ part: "tube", of: "light", shade: 4.4, at: [0, 8], size: [5, 11], top: 13, bulge: 1.2 },
		{ part: "tube", of: "light", shade: 3.6, at: [0, 4], size: [7, 5], top: 2 },
		{ part: "box", of: "wood", shade: 3, size: [12, 4], round: 1 },
		{ part: "box", of: "light", shade: 5, at: [0, 1], size: [6, 2] },
		{ part: "pixels", at: [0, 11], of: "light", rows: ["..7..", "77777", ".777.", ".7.7."] },
	],
};
