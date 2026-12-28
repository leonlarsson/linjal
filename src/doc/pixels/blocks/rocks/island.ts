import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ISLAND: IBlockRecipe = {
	id: "island",
	name: "Desert island",
	tags: "beach sea palm tropical castaway",
	parts: [
		{ part: "block", block: "palm", at: [-4, 10] },
		{ part: "box", of: "water", texture: "water", size: [74, 9], round: 4, isFlat: true },
		{ part: "ball", of: "sky", shade: 6, at: [0, 5], size: [57, 8], faces: [0, -0.2] },
		{
			part: "ball",
			of: "sand",
			shade: 4.6,
			texture: { layout: { kind: "plain" }, specks: 0.08 },
			at: [0, 6],
			size: [52, 18],
			keeps: "top",
		},
		{ part: "ball", of: "sand", shade: 4, at: [0, 6], size: [52, 5], keeps: "bottom" },
		{ part: "block", block: "grass-tuft", at: [-8, 13], scale: 0.8 },
		{ part: "rock", at: [15, 7], size: [9, 6] },
		{ part: "pixels", of: "brick", at: [6, 8], rows: ["..5..", "55655", ".555.", ".4.4."] },
	],
};
