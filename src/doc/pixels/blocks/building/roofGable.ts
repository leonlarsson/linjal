import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_GABLE: IBlockRecipe = {
	id: "roof-gable",
	name: "Gable roof",
	tags: "house top triangle attic",
	floats: true,
	picks: { tile: "brick|cloth|wood" },
	parts: [
		{
			part: "shape",
			of: "sand",
			shade: 5.4,
			points: [
				[-13, 0],
				[0, 14],
				[13, 0],
			],
		},
		{ part: "block", block: "window-round", at: [0, 0], scale: 0.7 },
		{
			part: "bar",
			of: "$tile",
			shade: 3.4,
			texture: "roof-tiles",
			from: [-17, -1],
			to: [0, 17],
			thick: 4,
		},
		{
			part: "bar",
			of: "$tile",
			shade: 4.6,
			texture: "roof-tiles",
			from: [17, -1],
			to: [0, 17],
			thick: 4,
		},
		{
			part: "bar",
			of: "wood",
			shade: 5,
			from: [-14, -1],
			to: [0, 14],
			thick: 1.5,
			isMirrored: true,
		},
		{ part: "box", of: "$tile", shade: 5.4, at: [0, 17], size: [4, 2] },
	],
};
