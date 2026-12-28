import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CHIMNEY_PIPE: IBlockRecipe = {
	id: "chimney-pipe",
	name: "Stovepipe",
	tags: "chimney metal roof flue",
	floats: true,
	parts: [
		{
			part: "tube",
			of: "metal",
			shade: 2.6,
			texture: { layout: { kind: "rows", heights: [6], widths: [99] }, joint: 1 },
			size: [5, 18],
		},
		{ part: "tube", of: "metal", shade: 1.4, size: [9, 2], top: 6 },
		{ part: "bar", of: "metal", shade: 2, from: [-1.5, 17], to: [-1.5, 21], isMirrored: true },
		{ part: "tube", of: "metal", shade: 3.4, at: [0, 20], size: [11, 4], top: 1 },
	],
};
