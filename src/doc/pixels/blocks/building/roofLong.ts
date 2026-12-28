import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_LONG: IBlockRecipe = {
	id: "roof-long",
	name: "Long roof",
	tags: "house top side tiles slope",
	floats: true,
	picks: { tile: "brick|cloth|wood" },
	parts: [
		{
			part: "shape",
			of: "$tile",
			texture: "roof-tiles",
			points: [
				[-24, 1],
				[-18, 16],
				[18, 16],
				[24, 1],
			],
			faces: [0.1, -0.45],
		},
		{ part: "box", of: "$tile", shade: 5.4, at: [0, 15], size: [38, 2] },
		{ part: "box", of: "wood", shade: 3, size: [48, 2] },
	],
};
