import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BOMB: IBlockRecipe = {
	id: "bomb",
	name: "Bomb",
	tags: "explosive fuse",
	outline: 0.8,
	lamp: { at: [6, 17], reach: 14 },
	parts: [
		{ part: "ball", of: "metal", shade: 1.4, at: [-1, 6.5], size: [14, 13] },
		{ part: "bar", of: "metal", shade: 3, from: [2, 11], to: [4, 14], thick: 4 },
		{ part: "bar", of: "sand", shade: 5, from: [4, 14], to: [7, 17], thick: 1 },
		{
			part: "pixels",
			at: [7, 15],
			of: "light",
			glows: true,
			rows: ["5.6.5", ".676.", "67776", ".676.", "5.6.5"],
		},
		{ part: "pixels", at: [2, 7], of: "metal", rows: ["66.", ".66", "..6"] },
	],
};
