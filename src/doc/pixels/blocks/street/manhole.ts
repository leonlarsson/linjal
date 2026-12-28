import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MANHOLE: IBlockRecipe = {
	id: "manhole",
	name: "Manhole cover",
	tags: "drain sewer lid street ground iron",
	parts: [
		{ part: "ball", of: "metal", shade: 1.4, at: [0, 4], size: [22, 9] },
		{
			part: "ball",
			of: "metal",
			shade: 3.4,
			faces: [0, -0.4],
			at: [0, 5],
			size: [20, 7],
			texture: { layout: { kind: "rows", heights: [2], widths: [3] }, joint: 1.6, relief: 0.4 },
		},
		{ part: "ring", of: "metal", shade: 4, at: [0, 5], size: [22, 9], thick: 1 },
	],
};
