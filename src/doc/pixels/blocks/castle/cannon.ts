import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CANNON: IBlockRecipe = {
	id: "cannon",
	name: "Cannon",
	tags: "artillery pirate war gun ship",
	outline: 0.6,
	parts: [
		{ part: "bar", of: "wood", shade: 3.4, from: [-18, 2], to: [2, 10], thick: 4 },
		{ part: "bar", of: "metal", shade: 2, from: [-9, 9], to: [17, 17], thick: 10, thin: 7 },
		{ part: "bar", of: "metal", shade: 3, from: [16, 17], to: [18, 17.6], thick: 9 },
		{ part: "bar", of: "metal", shade: 3, from: [2, 12.4], to: [4, 13], thick: 10 },
		{ part: "ball", of: "metal", shade: 2.4, at: [-11, 9], size: [5, 5] },
		{ part: "bar", of: "wood", shade: 4, from: [-7, 7], to: [7, 7], thick: 1.6 },
		{ part: "bar", of: "wood", shade: 4, from: [0, 1], to: [0, 14], thick: 1.6 },
		{ part: "ring", of: "wood", shade: 4.6, at: [0, 7], size: [15, 15], thick: 2 },
		{ part: "ball", of: "metal", shade: 4, at: [0, 7], size: [4, 4] },
		{
			part: "ball",
			of: "metal",
			shade: 2,
			at: [14, 3],
			size: [6, 6],
			repeat: { times: 2, by: [6, 0] },
		},
		{ part: "ball", of: "metal", shade: 2, at: [17, 7], size: [6, 6] },
	],
};
