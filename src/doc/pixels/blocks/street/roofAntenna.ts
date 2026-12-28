import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_ANTENNA: IBlockRecipe = {
	id: "roof-antenna",
	name: "Antenna",
	tags: "aerial tv roof mast signal",
	parts: [
		{ part: "tube", of: "metal", shade: 3.4, size: [1, 28] },
		{ part: "bar", of: "metal", shade: 4, from: [-11, 24], to: [11, 24] },
		{
			part: "bar",
			of: "metal",
			shade: 3.4,
			from: [-9, 21],
			to: [-9, 28],
			repeat: { times: 5, by: [4.5, 0] },
		},
		{ part: "bar", of: "metal", shade: 4, from: [-7, 16], to: [7, 16] },
		{ part: "bar", of: "metal", shade: 2.6, from: [0, 11], to: [6, 0], isMirrored: true },
	],
};
