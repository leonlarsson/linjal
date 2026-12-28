import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CORN: IBlockRecipe = {
	id: "corn",
	name: "Corn cob",
	tags: "vegetable cob maize",
	outline: 1,
	parts: [
		{
			part: "tube",
			of: "light",
			shade: 4.4,
			at: [0, 1],
			size: [8, 17],
			top: 4,
			bulge: 0.8,
			texture: {
				layout: { kind: "rows", heights: [2], widths: [2], shift: [0] },
				joint: 1.2,
				relief: 0.3,
			},
		},
		{
			part: "shape",
			of: "leaf",
			shade: 3.4,
			points: [
				[-1, 0],
				[-7, 5],
				[-7, 13],
				[-3, 7],
				[1, 0],
			],
		},
		{
			part: "shape",
			of: "leaf",
			shade: 4.8,
			points: [
				[-2, 0],
				[1, 7],
				[7, 12],
				[6, 5],
				[2, 0],
			],
		},
	],
};
