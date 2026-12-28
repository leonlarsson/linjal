import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LEAFY_POT_PLANT: IBlockRecipe = {
	id: "leafy-pot-plant",
	name: "Leafy pot plant",
	tags: "house plant leaves indoor monstera",
	outline: 0.4,
	parts: [
		{ part: "bar", of: "leaf", shade: 2.6, from: [0, 8], to: [-10, 15], thick: 1, sag: -2 },
		{ part: "bar", of: "leaf", shade: 2.6, from: [0, 8], to: [10, 17], thick: 1, sag: -2 },
		{ part: "bar", of: "leaf", shade: 2.6, from: [0, 8], to: [0, 24], thick: 1 },
		{
			part: "pixels",
			of: "leaf",
			at: [-9, 12],
			rows: ["..444..", ".454444", "4445.44", "3.44544", "3344445", ".33.44.", "..333.."],
		},
		{
			part: "pixels",
			of: "leaf",
			at: [9, 14],
			rows: ["..566..", "5556655", "55.6555", "456555.", "5555544", ".44.44.", "..444.."],
		},
		{
			part: "pixels",
			of: "leaf",
			at: [0, 20],
			rows: [
				"...66..",
				".566655",
				"5566.55",
				"5.56555",
				"4555655",
				"455.554",
				".445544",
				"..444..",
			],
		},
		{
			part: "pixels",
			of: "leaf",
			at: [-3, 10],
			rows: ["..55.", ".5455", "44545", "34444", ".333."],
		},
		{ part: "tube", of: "cloth", shade: 4, size: [8, 8], top: 12 },
		{ part: "box", of: "cloth", shade: 5, at: [0, 8], size: [13, 2] },
	],
};
