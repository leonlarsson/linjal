import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SATELLITE_DISH: IBlockRecipe = {
	id: "satellite-dish",
	name: "Satellite dish",
	tags: "antenna tv roof signal space",
	outline: 0.6,
	parts: [
		{ part: "tube", of: "metal", shade: 3, size: [3, 9] },
		{ part: "box", of: "metal", shade: 2.4, size: [9, 2] },
		{ part: "bar", of: "metal", shade: 3, from: [0, 14], to: [10, 21], thick: 1 },
		{
			part: "pixels",
			of: "stone",
			shade: 6,
			at: [-1, 6],
			rows: [
				"..55............",
				".5445...........",
				".544455.........",
				"54443455........",
				"544433445.......",
				"5444333445......",
				".5444333445.....",
				".54444333445....",
				"..54444333445...",
				"...54444433445..",
				"....5444444445..",
				".....55444445...",
				".......55555....",
			],
		},
		{ part: "bar", of: "metal", shade: 2.4, from: [-1, 13], to: [7, 20], thick: 1 },
		{ part: "ball", of: "bloom", shade: 4, at: [7.5, 20.5], size: [3, 3] },
	],
};
