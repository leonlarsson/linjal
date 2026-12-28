import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BAMBOO_CLUMP: IBlockRecipe = {
	id: "bamboo-clump",
	name: "Bamboo",
	tags: "canes asia green grove",
	sways: 2,
	parts: [
		{
			part: "tube",
			of: "leaf",
			shade: 2.2,
			texture: {
				layout: { kind: "rows", heights: [6], widths: [90] },
				joint: 1,
				relief: 0.4,
				vary: 0.2,
			},
			at: [-6, 0],
			size: [2, [28, 42]],
			lean: [-3, 3],
			repeat: { times: 3, by: [6, 0] },
		},
		{
			part: "tube",
			of: "leaf",
			shade: 4.8,
			texture: {
				layout: { kind: "rows", heights: [7], widths: [90] },
				joint: 2,
				relief: 0.8,
				vary: 0.2,
			},
			at: [-9, 0],
			size: [3, [28, 46]],
			lean: [-2, 2],
			repeat: { times: 4, by: [6, 0] },
		},
		{
			part: "pixels",
			of: "leaf",
			at: [
				[-11, 11],
				[18, 42],
			],
			rows: ["5......", ".54..66", "..5455.", "4433...", "...23.."],
			repeat: { times: 5, by: [0, 0] },
		},
		{
			part: "pixels",
			of: "leaf",
			at: [
				[-11, 11],
				[16, 40],
			],
			rows: ["......5", "66..45.", ".5545..", "...3344", "..32..."],
			repeat: { times: 5, by: [0, 0] },
		},
	],
};
