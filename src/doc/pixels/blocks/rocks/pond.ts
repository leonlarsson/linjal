import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POND: IBlockRecipe = {
	id: "pond",
	name: "Pond",
	tags: "water lake lily reeds garden",
	parts: [
		{ part: "block", block: "cattails", at: [-20, 9], scale: 0.8 },
		{ part: "box", of: "leaf", shade: 3.4, at: [0, 0], size: [60, 16], round: 8 },
		{
			part: "box",
			of: "earth",
			shade: 2.6,
			at: [0, 1],
			size: [56, 13],
			round: 6.5,
			isFlat: true,
		},
		{
			part: "box",
			of: "water",
			texture: "water",
			at: [0, 1],
			size: [54, 12],
			round: 6,
			isFlat: true,
		},
		{ part: "block", block: "lily-pads", at: [8, 3], scale: 1 },
		{ part: "pixels", of: "water", at: [-13, 5], rows: ["..7777...", "7.......7"] },
		{ part: "rock", at: [-25, 0], size: [9, 6] },
		{ part: "rock", at: [25, 0], size: [11, 6] },
		{ part: "rock", at: [18, -1], size: [6, 4] },
	],
};
