import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HYDRANGEA: IBlockRecipe = {
	id: "hydrangea",
	name: "Hydrangea",
	tags: "flower shrub blue pink balls",
	sways: 1,
	picks: { hue: "cloth|bloom" },
	parts: [
		{ part: "crown", of: "leaf", shade: 3.4, at: [0, 8], size: [28, 17] },
		{ part: "crown", of: "$hue", shade: 5, at: [-8, 11], size: [10, 9], leaf: 1 },
		{ part: "crown", of: "$hue", shade: 5, at: [8, 10], size: [10, 9], leaf: 1 },
		{ part: "crown", of: "$hue", shade: 5.2, at: [0, 15], size: [11, 9], leaf: 1 },
		{ part: "crown", of: "$hue", shade: 4.8, at: [-1, 6], size: [9, 7], leaf: 1 },
	],
};
