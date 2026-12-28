import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DUNGEON_STAIRS: IBlockRecipe = {
	id: "dungeon-stairs",
	name: "Stairs down",
	tags: "steps cellar descend dungeon level floor hole",
	outline: 0.4,
	parts: [
		{
			part: "shape",
			texture: "stone-blocks",
			shade: 4.6,
			points: [
				[-20, 0],
				[-16, 22],
				[16, 22],
				[20, 0],
			],
		},
		{
			part: "shape",
			of: "metal",
			shade: 0,
			points: [
				[-14, 2],
				[-11, 19],
				[11, 19],
				[14, 2],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 5,
			points: [
				[-14, 2],
				[-13.4, 5],
				[13.4, 5],
				[14, 2],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 3.8,
			points: [
				[-12, 6],
				[-11.6, 9],
				[11.6, 9],
				[12, 6],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 2.6,
			points: [
				[-10, 10],
				[-9.6, 12.6],
				[9.6, 12.6],
				[10, 10],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 1.4,
			points: [
				[-8, 14],
				[-7.6, 16],
				[7.6, 16],
				[8, 14],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 2,
			points: [
				[-14, 2],
				[-11, 19],
				[-7, 19],
				[-7, 16],
				[-9.6, 12],
				[-11.6, 8],
				[-13, 5],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 3,
			points: [
				[14, 2],
				[11, 19],
				[7, 19],
				[7, 16],
				[9.6, 12],
				[11.6, 8],
				[13, 5],
			],
		},
	],
};
