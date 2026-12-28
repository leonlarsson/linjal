import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLATFORM_GRASS: IBlockRecipe = {
	id: "platform-grass",
	name: "Grassy platform",
	tags: "island ledge jump game floating earth",
	floats: true,
	bobs: 1,
	parts: [
		{
			part: "shape",
			of: "earth",
			texture: "dirt",
			shade: 3.6,
			points: [
				[-17, 11],
				[-15, 6],
				[-9, 4],
				[-6, 1],
				[-1, 0],
				[4, 3],
				[10, 4],
				[15, 7],
				[17, 11],
			],
		},
		{ part: "rock", of: "stone", at: [-7, 5], size: [5, 3] },
		{ part: "rock", of: "stone", at: [8, 6], size: [4, 3] },
		{ part: "box", texture: "grass", shade: 3.6, at: [0, 9], size: [36, 4], round: 1 },
		{
			part: "fronds",
			of: "leaf",
			at: [-14, 11],
			count: 3,
			length: 4,
			repeat: { times: 5, by: [7, 0] },
		},
		{
			part: "box",
			of: "leaf",
			shade: 3,
			at: [-14, 7],
			size: [3, 3],
			repeat: { times: 4, by: [9, 0] },
			isFlat: true,
		},
	],
};
