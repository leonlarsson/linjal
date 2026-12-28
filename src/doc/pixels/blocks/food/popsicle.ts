import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POPSICLE: IBlockRecipe = {
	id: "popsicle",
	name: "Popsicle",
	tags: "ice lolly summer",
	outline: 1.1,
	picks: { ice: "bloom|water|light" },
	parts: [
		{ part: "box", of: "sand", shade: 5, size: [3, 6] },
		{ part: "box", of: "$ice", shade: 4.6, at: [0, 5], size: [10, 14], round: 4 },
		{ part: "box", of: "$ice", shade: 3.4, at: [-2, 7], size: [2, 9], isFlat: true },
		{ part: "box", of: "$ice", shade: 3.4, at: [2, 7], size: [2, 9], isFlat: true },
		{ part: "pixels", at: [3, 13], of: "sky", rows: ["66.", ".66", "..6"] },
	],
};
