import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WATERFALL: IBlockRecipe = {
	id: "waterfall",
	name: "Waterfall",
	tags: "river cliff water cascade",
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 3.6,
			texture: "cliff",
			points: [
				[-26, 2],
				[-25, 30],
				[-22, 48],
				[22, 48],
				[26, 28],
				[26, 2],
			],
		},
		{ part: "box", of: "leaf", texture: "grass", at: [-16, 45], size: [21, 6], round: 2 },
		{ part: "box", of: "leaf", texture: "grass", at: [17, 45], size: [21, 6], round: 2 },
		{
			part: "tube",
			of: "water",
			shade: 4.6,
			texture: { layout: { kind: "plain" }, grain: [1.2, 9, 2.6] },
			at: [0, 4],
			size: [20, 45],
			top: 14,
		},
		{ part: "box", of: "water", shade: 6, at: [0, 47], size: [14, 2], isFlat: true },
		{ part: "rock", shade: 3.2, at: [-15, 2], size: [12, 13], moss: "leaf" },
		{ part: "rock", shade: 3.8, at: [16, 2], size: [13, 10], moss: "leaf" },
		{ part: "box", of: "water", texture: "water", size: [56, 6], round: 3, isFlat: true },
		{ part: "puff", of: "sky", shade: 6, at: [0, 2], size: [26, 8] },
		{
			part: "pixels",
			of: "sky",
			at: [
				[-14, 14],
				[8, 16],
			],
			rows: ["7"],
			repeat: { times: 7, by: [0, 0] },
		},
	],
};
