import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MESA: IBlockRecipe = {
	id: "mesa",
	name: "Mesa",
	tags: "butte desert canyon western red rock",
	parts: [
		{
			part: "shape",
			of: "brick",
			texture: "canyon",
			points: [
				[-20, 12],
				[-18, 40],
				[-15, 43],
				[14, 43],
				[18, 39],
				[20, 12],
			],
		},
		{
			part: "shape",
			of: "brick",
			shade: 5.4,
			points: [
				[-18, 40],
				[-15, 43],
				[14, 43],
				[18, 40],
			],
			faces: [0, -0.3],
		},
		{
			part: "shape",
			of: "brick",
			shade: 3.6,
			texture: { layout: { kind: "plain" }, specks: 0.14, grain: [9, 3, 1] },
			points: [
				[-38, 0],
				[-22, 14],
				[-8, 11],
				[6, 14],
				[21, 13],
				[38, 0],
			],
		},
		{ part: "block", block: "saguaro", at: [-24, 0], scale: 0.45 },
	],
};
