import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const FOX: IBlockRecipe = {
	id: "fox",
	name: "Fox",
	tags: "animal forest red tail",
	outline: 0.8,
	parts: [
		{
			part: "pixels",
			of: "brick",
			shade: [4, 4.8],
			rows: [
				"................k..k...",
				"................44.44..",
				"...............444444..",
				"...............444k444.",
				"ww.............4444444k",
				"www4...........w44wwww.",
				"ww444.........4wwwww...",
				".w4444.444444444www....",
				"..444444444444444w.....",
				"...4444444444444.......",
				"....33444444444........",
				".......4433334444......",
				".......44.33..44.33....",
				".......kk.kk..kk.kk....",
				".......kk.kk..kk.kk....",
			],
			key: { w: ["stone", 7], k: ["metal", 1] },
		},
	],
};
