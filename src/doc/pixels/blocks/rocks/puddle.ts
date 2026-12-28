import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PUDDLE: IBlockRecipe = {
	id: "puddle",
	name: "Puddle",
	tags: "water rain wet ground small",
	parts: [
		{
			part: "pixels",
			of: "water",
			rows: [
				".......44444444.........",
				"...4445566777555444.....",
				".44556666555555555544...",
				"4455777755555556666554..",
				"44555555555577755555554.",
				".4445555666655555555444.",
				"....44444445555554444...",
				"...........44444........",
			],
		},
	],
};
