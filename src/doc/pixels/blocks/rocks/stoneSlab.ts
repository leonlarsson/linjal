import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STONE_SLAB: IBlockRecipe = {
	id: "stone-slab",
	name: "Flat stone",
	tags: "slab rock step ledge",
	outline: 0.6,
	parts: [
		{
			part: "box",
			of: "stone",
			shade: 3,
			texture: { layout: { kind: "plain" }, specks: 0.12, grain: [6, 2, 1] },
			size: [30, 5],
			round: 1,
			faces: [0, 0.2],
		},
		{
			part: "shape",
			of: "stone",
			shade: 4.4,
			texture: { layout: { kind: "plain" }, specks: 0.1, grain: [6, 2, 0.8] },
			points: [
				[-15, 5],
				[-11, 9],
				[12, 9],
				[15, 5],
			],
			faces: [0, -0.5],
		},
		{ part: "pixels", of: "leaf", at: [[-12, 12], 0], rows: ["..5.", "5.45", "3445"] },
	],
};
