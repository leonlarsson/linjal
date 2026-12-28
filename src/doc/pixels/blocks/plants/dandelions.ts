import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DANDELIONS: IBlockRecipe = {
	id: "dandelions",
	name: "Dandelions",
	tags: "weed clock wish seed yellow",
	sways: 1,
	parts: [
		{
			part: "pixels",
			of: "light",
			rows: [
				"......7.7....",
				".....7.7.7...",
				"....7.777.7..",
				".....77777...",
				"....7.777.7..",
				".....7.7.7...",
				"......7g7....",
				".566....g....",
				"45566...g....",
				".344....g....",
				"..g.....g.56.",
				"..g.....g.44.",
				"..g..l..g.g..",
				"k.gl.l.g.lg..",
				".kgkl.kgl.gl.",
				"..kk.k.gkl.k.",
			],
			key: { "7": ["sky", 7], g: ["leaf", 5], l: ["leaf", 5], k: ["leaf", 3] },
		},
	],
};
