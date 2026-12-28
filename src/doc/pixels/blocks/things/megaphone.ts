import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MEGAPHONE: IBlockRecipe = {
	id: "megaphone",
	name: "Megaphone",
	tags: "loud shout announce",
	outline: 1.1,
	parts: [
		{ part: "box", of: "metal", shade: 2.6, at: [-5, 1], size: [3, 6] },
		{ part: "bar", of: "brick", shade: 4, from: [-8, 7], to: [6, 10], thick: 5, thin: 13 },
		{ part: "ball", of: "stone", shade: 6, at: [7, 10], size: [5, 15] },
		{ part: "ball", of: "metal", shade: 2, at: [7, 10], size: [2, 9] },
		{
			part: "pixels",
			at: [13, 7],
			of: "light",
			rows: ["..6", "66.", "...", "666", "...", "66.", "..6"],
		},
	],
};
