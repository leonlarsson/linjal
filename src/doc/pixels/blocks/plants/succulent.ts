import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SUCCULENT: IBlockRecipe = {
	id: "succulent",
	name: "Succulent",
	tags: "small pot rosette desk plant",
	outline: 0.8,
	parts: [
		{
			part: "pixels",
			of: "pine",
			at: [0, 6],
			rows: [
				".....55....",
				"..4.5665.5.",
				"..4456655..",
				"44.456654.5",
				"34445655555",
				".3444555554",
				"..33444443.",
			],
		},
		{ part: "tube", of: "stone", shade: 5.4, size: [7, 5], top: 9 },
		{ part: "box", of: "stone", shade: 6, at: [0, 5], size: [9, 1] },
	],
};
