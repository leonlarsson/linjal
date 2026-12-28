import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BICYCLE: IBlockRecipe = {
	id: "bicycle",
	name: "Bicycle",
	tags: "bike cycle ride",
	picks: { paint: "bloom|cloth|leaf|light|water" },
	parts: [
		{ part: "ring", of: "metal", shade: 2.2, at: [-9, 6.5], size: [13, 13], thick: 1 },
		{ part: "ring", of: "metal", shade: 2.2, at: [9, 6.5], size: [13, 13], thick: 1 },
		{ part: "bar", of: "$paint", from: [-9, 7], to: [-1, 6] },
		{ part: "bar", of: "$paint", from: [-9, 7], to: [-4, 13] },
		{ part: "bar", of: "$paint", from: [-1, 6], to: [-5, 16] },
		{ part: "bar", of: "$paint", shade: 4.6, from: [-4, 13], to: [6, 14] },
		{ part: "bar", of: "$paint", from: [-1, 6], to: [6, 13] },
		{ part: "bar", of: "metal", shade: 5, from: [9, 7], to: [5, 18] },
		{ part: "bar", of: "metal", shade: 2, from: [5, 18], to: [9, 19] },
		{ part: "box", of: "wood", shade: 2.4, at: [-5.5, 16], size: [6, 2] },
		{ part: "ball", of: "metal", shade: 4, at: [-0.5, 6], size: [3, 3] },
		{ part: "bar", of: "metal", shade: 2, from: [0, 6], to: [2, 2] },
	],
};
