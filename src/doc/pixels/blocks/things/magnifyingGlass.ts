import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MAGNIFYING_GLASS: IBlockRecipe = {
	id: "magnifying-glass",
	name: "Magnifying glass",
	tags: "search look detective loupe",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [-7, 1], to: [-2, 6], thick: 3.4 },
		{ part: "ball", of: "sky", shade: 5.4, at: [3, 11], size: [12, 12] },
		{ part: "ring", of: "light", shade: 3.8, at: [3, 11], size: [14, 14], thick: 2 },
		{ part: "pixels", at: [4, 11], of: "stone", rows: [".77.", "..77", "...7"] },
	],
};
