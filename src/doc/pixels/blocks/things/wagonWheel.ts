import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WAGON_WHEEL: IBlockRecipe = {
	id: "wagon-wheel",
	name: "Wagon wheel",
	tags: "cart spokes",
	outline: 0.8,
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [-7, 9], to: [7, 9], thick: 2 },
		{ part: "bar", of: "wood", shade: 4, from: [0, 2], to: [0, 16], thick: 2 },
		{
			part: "bar",
			of: "wood",
			shade: 4,
			from: [-5, 4],
			to: [5, 14],
			thick: 1.6,
			isMirrored: true,
		},
		{ part: "ring", of: "wood", shade: 4.4, at: [0, 9], size: [18, 18], thick: 3 },
		{ part: "ring", of: "metal", shade: 3, at: [0, 9], size: [18, 18], thick: 1 },
		{ part: "ball", of: "metal", shade: 4, at: [0, 9], size: [4, 4] },
	],
};
