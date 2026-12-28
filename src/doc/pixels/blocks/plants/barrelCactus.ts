import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BARREL_CACTUS: IBlockRecipe = {
	id: "barrel-cactus",
	name: "Barrel cactus",
	tags: "desert round spikes flower",
	outline: 0.3,
	parts: [
		{
			part: "ball",
			of: "leaf",
			shade: 3.8,
			texture: {
				layout: { kind: "rows", heights: [99], widths: [3] },
				joint: 1.3,
				relief: 0.3,
				vary: 0,
			},
			at: [0.5, 7],
			size: [17, 16],
		},
		{
			part: "pixels",
			of: "light",
			at: [0, 1],
			rows: [
				"....6....6....",
				"..............",
				".6.....6.....6",
				"...6......6...",
				"6.....6......6",
				"..6......6....",
				".....6......6.",
				"..6......6....",
			],
		},
		{
			part: "pixels",
			of: "bloom",
			at: [0, 14],
			rows: ["..5.5..", ".55655.", "456l654"],
			key: { l: ["light", 6] },
		},
	],
};
