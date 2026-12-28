import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_CONE: IBlockRecipe = {
	id: "roof-cone",
	name: "Pointed roof",
	tags: "tower spire cone turret",
	floats: true,
	picks: { tile: "cloth|brick|pine" },
	parts: [
		{
			part: "tube",
			of: "$tile",
			texture: "roof-tiles",
			at: [0, 1],
			size: [30, 28],
			top: 1,
			bulge: -1.5,
		},
		{ part: "tube", of: "$tile", shade: 2.4, size: [32, 2] },
		{ part: "bar", of: "metal", shade: 3, from: [0.5, 28], to: [0.5, 36] },
		{ part: "pixels", at: [3, 32], of: "bloom", rows: ["44...", "4444.", "33333", "33..."] },
	],
};
