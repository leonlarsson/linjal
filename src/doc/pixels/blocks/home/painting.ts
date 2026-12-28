import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PAINTING: IBlockRecipe = {
	id: "painting",
	name: "Picture on a wall",
	tags: "art frame landscape painting",
	outline: 1,
	floats: true,
	parts: [
		{ part: "box", of: "light", shade: 3.6, size: [26, 20] },
		{ part: "box", of: "light", shade: 5, at: [0, 1], size: [24, 18] },
		{ part: "box", of: "light", shade: 2, at: [0, 2], size: [22, 16], isFlat: true },
		{ part: "box", of: "sky", shade: 4.6, at: [0, 3], size: [20, 14], isFlat: true },
		{ part: "ball", of: "light", shade: 5.6, at: [5, 13], size: [4, 4] },
		{
			part: "shape",
			of: "metal",
			shade: 4,
			points: [
				[-10, 7],
				[-5, 14],
				[1, 7],
			],
		},
		{
			part: "shape",
			of: "stone",
			shade: 7,
			points: [
				[-7, 11],
				[-5, 14],
				[-2, 11],
			],
		},
		{
			part: "shape",
			of: "metal",
			shade: 3,
			points: [
				[-3, 7],
				[3, 12],
				[9, 7],
			],
		},
		{ part: "box", of: "leaf", shade: 3.4, at: [0, 3], size: [20, 4], isFlat: true },
		{
			part: "pixels",
			at: [0, 3],
			of: "leaf",
			key: { w: ["water", 5] },
			rows: ["5555....55555555....", "555555.....wwwww5555", "4444444..wwwwwww5555"],
		},
	],
};
