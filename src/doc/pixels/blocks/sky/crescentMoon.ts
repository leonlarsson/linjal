import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CRESCENT_MOON: IBlockRecipe = {
	id: "crescent-moon",
	name: "Crescent moon",
	tags: "sky night lunar",
	floats: true,
	lamp: { at: [0, 8], reach: 44 },
	parts: [
		{
			part: "pixels",
			of: "light",
			glows: true,
			rows: [
				".....667.....",
				"...6677......",
				"..5677.......",
				".5667........",
				".5677........",
				"5667.........",
				"5667.........",
				"5667.........",
				"5677.........",
				"56677.......7",
				".56677.....77",
				".556677..777.",
				"..5566777766.",
				"...55666665..",
				".....5555....",
			],
		},
	],
};
