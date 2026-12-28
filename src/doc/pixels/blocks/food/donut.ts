import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DONUT: IBlockRecipe = {
	id: "donut",
	name: "Donut",
	tags: "doughnut sprinkles dessert",
	outline: 1.1,
	picks: { icing: "bloom|bloom|cloth|leaf" },
	parts: [
		{ part: "ball", of: "wood", shade: 5, at: [0, 7], size: [18, 14] },
		{
			part: "pixels",
			at: [0, 2],
			of: "$icing",
			key: { a: ["light", 7], b: ["water", 6], c: ["stone", 7], o: ["stone", 1] },
			rows: [
				".....445555.....",
				"...44a4555c55...",
				"..4444c4b5555a..",
				".b444445555b555.",
				"444a4400005555c5",
				"3444400000055555",
				"34c4440000555a55",
				".344444444455 ..",
				"..3b.444a..44...",
				".......4........",
			],
		},
		{ part: "pixels", at: [0, 6], of: "wood", rows: [".1111.", "111111", "444444", ".5555."] },
	],
};
