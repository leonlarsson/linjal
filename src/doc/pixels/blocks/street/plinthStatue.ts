import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLINTH_STATUE: IBlockRecipe = {
	id: "plinth-statue",
	name: "Statue on a plinth",
	tags: "monument sculpture hero stone square park",
	outline: 0.6,
	parts: [
		{ part: "box", of: "stone", shade: 3.6, size: [24, 3] },
		{ part: "box", texture: "ashlar", shade: 4.4, at: [0, 3], size: [18, 12] },
		{ part: "box", of: "light", shade: 3.4, at: [0, 7], size: [8, 4] },
		{ part: "box", of: "stone", shade: 5.2, at: [0, 15], size: [21, 2] },
		{ part: "bar", of: "water", shade: 4.4, from: [5, 28], to: [10, 42], thick: 1 },
		{ part: "bar", of: "water", shade: 3.4, from: [-2, 25], to: [-4, 17], thick: 3 },
		{ part: "bar", of: "water", shade: 4, from: [2, 25], to: [4, 17], thick: 3 },
		{
			part: "shape",
			of: "water",
			shade: 2.6,
			points: [
				[-3, 33],
				[-10, 18],
				[-3, 20],
			],
		},
		{ part: "tube", of: "water", shade: 4, at: [0, 23], size: [6, 11], top: 8 },
		{ part: "bar", of: "water", shade: 4.4, from: [3, 32], to: [8, 36], thick: 3 },
		{ part: "bar", of: "water", shade: 3, from: [-4, 32], to: [-5, 25], thick: 2 },
		{ part: "ball", of: "water", shade: 4.4, at: [0, 37], size: [7, 7] },
		{ part: "bar", of: "water", shade: 5, from: [8, 35], to: [12, 46], thick: 1 },
	],
};
