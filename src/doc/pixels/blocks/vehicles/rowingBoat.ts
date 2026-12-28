import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROWING_BOAT: IBlockRecipe = {
	id: "rowing-boat",
	name: "Rowing boat",
	tags: "rowboat oars lake water dinghy",
	outline: 0.6,
	bobs: 1,
	picks: { paint: "brick|cloth|leaf|water" },
	parts: [
		{ part: "bar", of: "wood", shade: 5, from: [-14, 17], to: [6, 7], thick: 1 },
		{
			part: "shape",
			of: "wood",
			shade: 2,
			points: [
				[-20, 11],
				[20, 12],
				[16, 6],
				[-16, 6],
			],
		},
		{
			part: "box",
			of: "wood",
			shade: 5,
			at: [-7, 8],
			size: [5, 2],
			repeat: { times: 2, by: [13, 0] },
		},
		{
			part: "shape",
			texture: "logs",
			of: "wood",
			shade: 4.2,
			points: [
				[-21, 9],
				[22, 9],
				[16, 1],
				[12, 0],
				[-13, 0],
				[-18, 2],
			],
		},
		{
			part: "shape",
			of: "$paint",
			points: [
				[-22, 11],
				[-21, 8],
				[21, 8],
				[25, 13],
				[18, 10],
				[-18, 10],
			],
		},
		{ part: "bar", of: "wood", shade: 5.4, from: [-1, 13], to: [12, 0], thick: 1 },
		{ part: "bar", of: "wood", shade: 5, from: [10, 3], to: [15, -2], thick: 3 },
	],
};
