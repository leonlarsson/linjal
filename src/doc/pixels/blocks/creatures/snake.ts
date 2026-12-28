import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SNAKE: IBlockRecipe = {
	id: "snake",
	name: "Snake",
	tags: "serpent cobra animal reptile",
	outline: 0.7,
	picks: { skin: "leaf|light|brick|bloom" },
	parts: [
		{ part: "bar", of: "$skin", shade: 3.4, from: [-8, 2], to: [-17, 5], thick: 3, thin: 1 },
		{ part: "ball", of: "$skin", shade: 3.6, at: [0, 3], size: [24, 7], texture: "checked" },
		{ part: "ball", of: "$skin", shade: 4, at: [0, 7], size: [18, 6], texture: "checked" },
		{ part: "bar", of: "$skin", shade: 4, from: [1, 8], to: [-1, 15], thick: 5, thin: 4 },
		{ part: "bar", of: "$skin", shade: 4.4, from: [-1, 14], to: [4, 22], thick: 5, thin: 4 },
		{ part: "ball", of: "$skin", shade: 4.6, at: [7, 22], size: [11, 7] },
		{ part: "box", of: "metal", shade: 0, at: [9, 23], size: [1, 2] },
		{ part: "pixels", of: "bloom", shade: 3, at: [15, 19], rows: ["...4", "444.", "...4"] },
	],
};
