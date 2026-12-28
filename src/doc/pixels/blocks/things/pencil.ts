import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PENCIL: IBlockRecipe = {
	id: "pencil",
	name: "Pencil",
	tags: "write draw school",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "light", shade: 4.6, from: [-4, 4], to: [4, 12], thick: 4.4 },
		{ part: "bar", of: "metal", shade: 5, from: [4, 12], to: [5, 13], thick: 4.4 },
		{ part: "bar", of: "bloom", shade: 5, from: [6, 14], to: [7, 15], thick: 4.4 },
		{
			part: "pixels",
			at: [-6, 0],
			of: "sand",
			rows: ["566..", "5666.", "05666", "00555"],
			key: { 0: ["metal", 1] },
		},
	],
};
