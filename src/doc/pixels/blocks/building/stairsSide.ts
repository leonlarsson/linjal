import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STAIRS_SIDE: IBlockRecipe = {
	id: "stairs-side",
	name: "Stone stairs",
	tags: "steps climb up",
	outline: 0.6,
	parts: [
		{
			part: "shape",
			texture: "stone-blocks",
			shade: 3.6,
			points: [
				[-15, 0],
				[-15, 4],
				[-10, 4],
				[-10, 8],
				[-5, 8],
				[-5, 12],
				[0, 12],
				[0, 16],
				[5, 16],
				[5, 20],
				[10, 20],
				[10, 24],
				[15, 24],
				[15, 0],
			],
		},
		{
			part: "box",
			of: "stone",
			shade: 5.4,
			at: [-12.5, 3],
			size: [6, 2],
			repeat: { times: 6, by: [5, 4] },
		},
	],
};
