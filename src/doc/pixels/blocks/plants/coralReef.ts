import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CORAL_REEF: IBlockRecipe = {
	id: "coral-reef",
	name: "Coral reef",
	tags: "sea ocean underwater fish",
	parts: [
		{ part: "block", block: "coral", at: [-13, 6], scale: 0.8 },
		{ part: "block", block: "seaweed", at: [2, 6] },
		{ part: "rock", of: "stone", shade: 3, at: [0, 0], size: [46, 10] },
		{ part: "block", block: "tube-coral", at: [13, 3], scale: 0.9 },
		{
			part: "ball",
			of: "bloom",
			shade: 4,
			texture: { layout: { kind: "plain" }, veins: -0.7, specks: 0.2 },
			at: [-3, 5],
			size: [15, 12],
		},
		{
			part: "pixels",
			of: "light",
			at: [-14, 2],
			rows: ["..5..", "..5..", "55655", ".555.", ".4.4."],
		},
	],
};
