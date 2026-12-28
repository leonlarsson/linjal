import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SPELLBOOK: IBlockRecipe = {
	id: "spellbook",
	name: "Book",
	tags: "read magic tome",
	outline: 1.1,
	picks: { cover: "cloth|brick|leaf|bloom" },
	parts: [
		{ part: "box", of: "$cover", shade: 3, size: [14, 17], round: 1 },
		{ part: "box", of: "sand", shade: 6, at: [1, 1], size: [12, 3], isFlat: true },
		{ part: "box", of: "sand", shade: 4.4, at: [1, 2], size: [12, 1], isFlat: true },
		{ part: "box", of: "$cover", shade: 4.4, at: [1, 4], size: [12, 13] },
		{ part: "box", of: "$cover", shade: 2.6, at: [-5, 1], size: [2, 16] },
		{
			part: "pixels",
			at: [1, 6],
			of: "light",
			rows: [
				"5......5",
				"........",
				"...56...",
				"..5667..",
				"..5667..",
				"...56...",
				"........",
				"5......5",
			],
		},
	],
};
