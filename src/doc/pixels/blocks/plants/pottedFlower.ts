import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POTTED_FLOWER: IBlockRecipe = {
	id: "potted-flower",
	name: "Potted flower",
	tags: "window house plant geranium indoor",
	outline: 0.6,
	picks: { hue: "bloom|light|cloth|sky" },
	parts: [
		{ part: "tube", of: "leaf", shade: 3.4, at: [0, 6], size: [1, 10] },
		{
			part: "pixels",
			of: "leaf",
			at: [0, 7],
			rows: ["44....5", "3444.55", ".334g55", "...3g5."],
			key: { g: ["leaf", 3] },
		},
		{
			part: "pixels",
			of: "$hue",
			at: [0, 13],
			rows: ["..565..", ".55665.", "5544665", "654l456", "4554455", ".45545.", "..444.."],
			key: { l: ["light", 6] },
		},
		{ part: "tube", of: "brick", shade: 4, size: [6, 5], top: 9 },
		{ part: "box", of: "brick", shade: 5, at: [0, 5], size: [11, 2] },
	],
};
