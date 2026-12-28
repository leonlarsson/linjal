import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_PLASTER: IBlockRecipe = {
	id: "wall-plaster",
	name: "Worn plaster wall",
	tags: "piece house stucco old brick showing",
	parts: [
		{ part: "box", texture: "brick", size: [24, 24], isFlat: true },
		{
			part: "box",
			of: "sand",
			shade: 5.2,
			at: [0, 0],
			size: [24, 24],
			isFlat: true,
			texture: { layout: { kind: "plain" }, grain: [5, 2, 0.6] },
		},
		{
			part: "shape",
			texture: "brick",
			points: [
				[-12, 0],
				[-12, 9],
				[-9, 10],
				[-7, 7],
				[-3, 8],
				[0, 4],
				[3, 4],
				[5, 0],
			],
		},
		{
			part: "shape",
			texture: "brick",
			points: [
				[3, 13],
				[5, 17],
				[9, 18],
				[10, 14],
				[7, 11],
			],
		},
	],
};
