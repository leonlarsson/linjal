import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BALLOON: IBlockRecipe = {
	id: "balloon",
	name: "Balloon",
	tags: "party red float",
	outline: 1,
	bobs: 1,
	floats: true,
	picks: { skin: "bloom|cloth|light|leaf" },
	parts: [
		{ part: "bar", of: "stone", shade: 5.4, from: [0, 0], to: [0, 10], thick: 1, sag: 1 },
		{ part: "ball", of: "$skin", shade: 4.2, at: [0, 18], size: [13, 15] },
		{ part: "pixels", at: [0, 9], of: "$skin", rows: [".33.", "3344"] },
		{ part: "pixels", at: [3, 20], of: "stone", rows: ["7.", "77", ".7"] },
	],
};
