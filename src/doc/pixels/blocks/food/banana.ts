import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BANANA: IBlockRecipe = {
	id: "banana",
	name: "Banana",
	tags: "fruit yellow",
	outline: 1.2,
	parts: [
		{
			part: "pixels",
			of: "light",
			key: { w: ["wood", 2] },
			rows: [
				"...........w..",
				"...........w4.",
				"...........54.",
				"...........565",
				"..........4566",
				"..........4566",
				".........44566",
				"........445566",
				"w.....44455666",
				"w44444445566 .",
				".3344444555 ..",
				"...333444....",
			],
		},
	],
};
