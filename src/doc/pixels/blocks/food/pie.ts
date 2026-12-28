import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PIE: IBlockRecipe = {
	id: "pie",
	name: "Pie",
	tags: "apple baked lattice dessert",
	outline: 0.9,
	parts: [
		{ part: "tube", of: "metal", shade: 4.4, size: [16, 5], top: 22 },
		{ part: "ball", of: "bloom", shade: 2.6, at: [0, 6], size: [22, 14], keeps: "top" },
		{
			part: "pixels",
			at: [0, 6],
			of: "wood",
			rows: [
				".......555555.......",
				".....55..55..55.....",
				"...55..55..55..55...",
				"..5..55..55..55..5..",
				".5555..55..55..5555.",
				"4..55..55..55..55..5",
			],
		},
		{
			part: "pixels",
			at: [0, 4],
			of: "wood",
			rows: [".55.55.55.55.55.55.55.55", "444444455555555556666666"],
		},
	],
};
