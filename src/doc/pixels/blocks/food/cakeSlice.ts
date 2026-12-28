import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CAKE_SLICE: IBlockRecipe = {
	id: "cake-slice",
	name: "Slice of cake",
	tags: "strawberry dessert",
	outline: 1,
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 6.6,
			points: [
				[-9, 9],
				[8, 9],
				[5, 13],
			],
		},
		{ part: "box", of: "sand", shade: 4.6, size: [17, 9], isFlat: true },
		{ part: "box", of: "bloom", shade: 4.2, at: [0, 4], size: [17, 2], isFlat: true },
		{ part: "box", of: "stone", shade: 7, at: [0, 8], size: [17, 2], isFlat: true },
		{
			part: "pixels",
			at: [4, 12],
			of: "bloom",
			key: { g: ["leaf", 5] },
			rows: [".gg..", "3445.", "34455", ".344."],
		},
	],
};
