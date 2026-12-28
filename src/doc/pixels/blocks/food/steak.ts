import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STEAK: IBlockRecipe = {
	id: "steak",
	name: "Steak",
	tags: "meat beef raw t-bone",
	outline: 1.2,
	parts: [
		{
			part: "pixels",
			of: "brick",
			key: { w: ["sand", 6], b: ["stone", 7] },
			rows: [
				"....wwwwwww....",
				"..www4444wwww..",
				".ww44444445bbww",
				"ww4444w445bb44w",
				"w4444ww44bb455w",
				"w44444444bb4w5w",
				"w34ww444bb4w45w",
				"w3344444bb4444w",
				"ww3334ww334444w",
				".www3333333444w",
				"...wwwww33333ww",
				"......wwwwwwww.",
			],
		},
	],
};
