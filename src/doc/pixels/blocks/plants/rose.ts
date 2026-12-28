import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROSE: IBlockRecipe = {
	id: "rose",
	name: "Rose",
	tags: "flower red love single",
	sways: 1,
	parts: [
		{
			part: "pixels",
			of: "bloom",
			shade: 3.6,
			rows: [
				"...45...",
				"..3456..",
				".345654.",
				"34336554",
				"34543445",
				"23455543",
				".233433.",
				"..k22k..",
				"...gg...",
				"...g..ll",
				"kk.g.lkl",
				".kkgkl..",
				"..kgg...",
				"...g....",
				"..tg....",
				"...g....",
				"...gt...",
				"...g....",
			],
			key: { g: ["leaf", 2], k: ["leaf", 3], l: ["leaf", 5], t: ["wood", 4] },
		},
	],
};
