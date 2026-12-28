import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CABBAGE_PLANT: IBlockRecipe = {
	id: "cabbage-plant",
	name: "Cabbage",
	tags: "farm crop vegetable garden lettuce",
	outline: 0.4,
	parts: [
		{
			part: "pixels",
			of: "leaf",
			rows: [
				".......5665.......",
				"..44..566765..55..",
				".34445667766555565",
				"344345677676545655",
				"34434566766654455.",
				"334434556655444553",
				".3344344554443454.",
				"..33344333344445..",
				"....3334444433....",
			],
		},
	],
};
