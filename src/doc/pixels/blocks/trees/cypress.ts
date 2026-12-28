import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CYPRESS: IBlockRecipe = {
	id: "cypress",
	name: "Cypress",
	tags: "italian tall evergreen garden",
	sways: 1,
	parts: [
		{ part: "tube", of: "wood", shade: 3, size: [3, 5] },
		{
			part: "tube",
			of: "pine",
			shade: 3.8,
			texture: { layout: { kind: "plain" }, grain: [1.3, 5, 2.2], specks: 0.12 },
			at: [0, 3],
			size: [6, [38, 46]],
			top: 0,
			bulge: [4.2, 5],
		},
	],
};
