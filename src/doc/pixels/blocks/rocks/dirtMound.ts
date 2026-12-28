import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DIRT_MOUND: IBlockRecipe = {
	id: "dirt-mound",
	name: "Dirt mound",
	tags: "earth soil heap dig grave",
	parts: [
		{
			part: "shape",
			of: "earth",
			texture: "dirt",
			points: [
				[-17, 0],
				[-12, 6],
				[-5, 11],
				[2, 13],
				[8, 9],
				[13, 5],
				[17, 0],
			],
			faces: [0.1, -0.2],
		},
		{
			part: "ball",
			of: "earth",
			shade: [3, 5.4],
			at: [
				[-14, 14],
				[0.5, 5],
			],
			size: [3, 3],
			repeat: { times: 7, by: [0, 0] },
		},
		{ part: "rock", at: [[-15, 15], 0], size: [5, 3] },
	],
};
