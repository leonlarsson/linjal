import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PAGODA_FLOOR: IBlockRecipe = {
	id: "pagoda-floor",
	name: "Pagoda floor",
	tags: "japan china shrine roof storey",
	outline: 0.3,
	parts: [
		{ part: "box", of: "sand", shade: 5.4, size: [28, 12] },
		{ part: "box", of: "light", shade: 5.4, glows: true, at: [0, 0], size: [8, 9] },
		{ part: "box", of: "brick", shade: 3, at: [-13, 0], size: [2, 12], isMirrored: true },
		{ part: "box", of: "brick", shade: 3, at: [-5, 0], size: [2, 12], isMirrored: true },
		{ part: "box", of: "brick", shade: 3, at: [0, 0], size: [1, 9], isFlat: true },
		{ part: "box", of: "brick", shade: 3.6, at: [0, 0], size: [30, 2] },
		{ part: "box", of: "brick", shade: 2.6, at: [0, 9], size: [32, 2] },
		{
			part: "shape",
			of: "cloth",
			texture: "roof-tiles",
			points: [
				[-27, 15],
				[-24, 11],
				[-14, 10],
				[14, 10],
				[24, 11],
				[27, 15],
				[18, 14],
				[12, 19],
				[-12, 19],
				[-18, 14],
			],
			faces: [0, -0.3],
		},
	],
};
