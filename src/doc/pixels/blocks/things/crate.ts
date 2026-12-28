import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CRATE: IBlockRecipe = {
	id: "crate",
	name: "Crate",
	tags: "box cargo wooden",
	outline: 0.9,
	parts: [
		{ part: "box", texture: "planks", shade: 3.4, size: [18, 17] },
		{ part: "bar", of: "wood", shade: 4.8, from: [-7, 2], to: [7, 15], thick: 3 },
		{ part: "box", of: "wood", shade: 4.8, size: [18, 3] },
		{ part: "box", of: "wood", shade: 5, at: [0, 14], size: [18, 3] },
		{ part: "box", of: "wood", shade: 4.6, at: [-8, 0], size: [3, 17], isMirrored: true },
		{
			part: "pixels",
			at: [0, 1],
			of: "metal",
			rows: [
				"5..............5",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"",
				"5..............5",
			],
		},
	],
};
