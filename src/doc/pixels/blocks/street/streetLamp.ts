import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STREET_LAMP: IBlockRecipe = {
	id: "street-lamp",
	name: "Street lamp",
	tags: "light road night post modern",
	lamp: { at: [11, 38], reach: 46 },
	parts: [
		{ part: "tube", of: "metal", shade: 2.6, size: [2, 38] },
		{ part: "tube", of: "metal", shade: 2.4, size: [6, 5], top: 4 },
		{ part: "bar", of: "metal", shade: 2.8, from: [0, 37], to: [9, 42], thick: 2 },
		{ part: "box", of: "metal", shade: 3, at: [11, 41], size: [10, 3], round: 1 },
		{ part: "box", of: "light", shade: 7, glows: true, at: [11, 40], size: [8, 1] },
	],
};
