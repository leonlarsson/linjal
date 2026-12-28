import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHEESE: IBlockRecipe = {
	id: "cheese",
	name: "Cheese",
	tags: "wedge yellow dairy",
	outline: 1.1,
	parts: [
		{
			part: "shape",
			of: "light",
			shade: 6.2,
			points: [
				[-9, 6],
				[9, 6],
				[4, 12],
			],
		},
		{ part: "box", of: "light", shade: 4.2, size: [18, 6], isFlat: true },
		{
			part: "pixels",
			at: [0, 1],
			of: "light",
			rows: [".....22......", "22..2222..22.", "222..22..2222", ".2........22."],
		},
		{ part: "pixels", at: [3, 8], of: "light", rows: ["44"] },
	],
};
