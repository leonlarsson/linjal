import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FISHING_ROD: IBlockRecipe = {
	id: "fishing-rod",
	name: "Fishing rod",
	tags: "fish hook angler pole",
	outline: 0.8,
	parts: [
		{ part: "bar", of: "wood", shade: 4.6, from: [-9, 1], to: [7, 22], thick: 2.6, thin: 1 },
		{ part: "bar", of: "brick", shade: 3.6, from: [-9, 1], to: [-6, 5], thick: 3 },
		{ part: "ball", of: "metal", shade: 4, at: [-3, 6], size: [5, 5] },
		{ part: "bar", of: "sky", shade: 6, from: [8, 22], to: [8, 8], thick: 1 },
		{
			part: "pixels",
			at: [8, 1],
			of: "metal",
			key: { r: ["brick", 4], s: ["stone", 7] },
			rows: [".rr.", "rrrr", "ssss", ".ss.", "..5.", "..5.", "5.5.", ".5.."],
		},
	],
};
