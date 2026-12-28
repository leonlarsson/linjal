import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CRATERED_PLANET: IBlockRecipe = {
	id: "cratered-planet",
	name: "Cratered planet",
	tags: "sky space red world asteroid",
	floats: true,
	picks: { ground: "brick|bloom|stone|sand" },
	parts: [
		{ part: "ball", of: "$ground", size: [22, 22] },
		{ part: "ball", of: "$ground", shade: 2.6, at: [-3, 4], size: [7, 6] },
		{ part: "ball", of: "$ground", shade: 5, at: [-2.5, 3], size: [6, 4], keeps: "bottom" },
		{ part: "ball", of: "$ground", shade: 2.6, at: [5, -2], size: [5, 5] },
		{ part: "ball", of: "$ground", shade: 5, at: [5, -3], size: [5, 3], keeps: "bottom" },
		{ part: "ball", of: "$ground", shade: 2.4, at: [-5, -6], size: [4, 3] },
		{ part: "ball", of: "$ground", shade: 2.8, at: [4, 6], size: [3, 3] },
	],
};
