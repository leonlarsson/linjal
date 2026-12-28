import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ARMCHAIR: IBlockRecipe = {
	id: "armchair",
	name: "Armchair",
	tags: "seat cozy sofa",
	outline: 0.8,
	picks: { cover: "brick|cloth|leaf" },
	parts: [
		{ part: "box", of: "wood", shade: 2.6, at: [-7, 0], size: [2, 3], isMirrored: true },
		{ part: "box", of: "$cover", shade: 3.6, at: [0, 6], size: [18, 15], round: 5 },
		{
			part: "pixels",
			at: [0, 13],
			of: "$cover",
			rows: ["2....2....2", "...........", "...2....2.."],
		},
		{ part: "box", of: "$cover", shade: 5, at: [0, 6], size: [12, 5], round: 2 },
		{ part: "box", of: "$cover", shade: 3.2, at: [0, 2], size: [14, 4] },
		{ part: "box", of: "$cover", shade: 4, at: [-9, 2], size: [6, 9], round: 2 },
		{ part: "box", of: "$cover", shade: 4.6, at: [9, 2], size: [6, 9], round: 2 },
	],
};
