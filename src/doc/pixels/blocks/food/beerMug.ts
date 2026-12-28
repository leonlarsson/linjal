import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BEER_MUG: IBlockRecipe = {
	id: "beer-mug",
	name: "Mug of ale",
	tags: "beer foam tavern drink",
	outline: 1,
	parts: [
		{ part: "ring", of: "wood", shade: 4, at: [7, 7], size: [8, 9], thick: 2 },
		{
			part: "tube",
			of: "wood",
			shade: 4.2,
			size: [13, 13],
			texture: {
				layout: { kind: "rows", heights: [99], widths: [3] },
				joint: 1.2,
				relief: 0.2,
			},
		},
		{
			part: "tube",
			of: "metal",
			shade: 3.6,
			at: [0, 2],
			size: [13, 2],
			repeat: { times: 2, by: [0, 7] },
		},
		{ part: "puff", of: "sand", shade: 5.8, at: [0, 11], size: [16, 7] },
		{ part: "box", of: "sand", shade: 5.8, at: [-4, 8], size: [2, 4] },
	],
};
