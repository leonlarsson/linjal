import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HAMMER: IBlockRecipe = {
	id: "hammer",
	name: "Hammer",
	tags: "tool build nail",
	outline: 1.2,
	parts: [
		{ part: "bar", of: "wood", shade: 4.4, from: [0, 0], to: [0, 14], thick: 3 },
		{ part: "box", of: "brick", shade: 3.6, at: [0, 0], size: [4, 6], round: 1 },
		{ part: "box", of: "metal", shade: 4.4, at: [0, 11], size: [12, 5] },
		{ part: "box", of: "metal", shade: 3.6, at: [-6, 10], size: [4, 7], round: 1 },
		{ part: "box", of: "metal", shade: 5.2, at: [6, 10], size: [4, 7], round: 1 },
	],
};
