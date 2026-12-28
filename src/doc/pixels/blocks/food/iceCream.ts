import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ICE_CREAM: IBlockRecipe = {
	id: "ice-cream",
	name: "Ice cream",
	tags: "cone scoop summer",
	outline: 1.1,
	picks: { lowScoop: "bloom|leaf|sand", highScoop: "stone|wood|bloom" },
	parts: [
		{
			part: "shape",
			of: "wood",
			shade: 4.8,
			texture: { layout: { kind: "rows", heights: [3], widths: [3] }, joint: 1.4 },
			points: [
				[-5, 12],
				[5, 12],
				[1, 0],
				[-1, 0],
			],
		},
		{ part: "ball", of: "$lowScoop", shade: 5, at: [0, 14], size: [14, 9] },
		{ part: "ball", of: "$highScoop", shade: 5.4, at: [0, 19], size: [12, 10] },
		{ part: "ball", of: "brick", shade: 3.6, at: [0, 25], size: [4, 4] },
	],
};
