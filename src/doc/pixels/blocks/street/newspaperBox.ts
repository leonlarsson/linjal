import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const NEWSPAPER_BOX: IBlockRecipe = {
	id: "newspaper-box",
	name: "Newspaper box",
	tags: "news dispenser street paper",
	outline: 0.8,
	picks: { paint: "cloth|light|bloom" },
	parts: [
		{ part: "box", of: "metal", shade: 2, at: [-4, 0], size: [2, 5], isMirrored: true },
		{ part: "box", of: "$paint", shade: 4, at: [0, 4], size: [13, 15], round: 1 },
		{ part: "box", of: "metal", shade: 1.4, at: [0, 9], size: [9, 7] },
		{
			part: "pixels",
			of: "stone",
			shade: 7,
			at: [0, 9],
			rows: ["4444444", "4111114", "4444444", "4224114", "4224444", "4224114"],
		},
		{ part: "box", of: "metal", shade: 5, at: [0, 7], size: [5, 1] },
	],
};
