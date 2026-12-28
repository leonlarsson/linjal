import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ORANGE: IBlockRecipe = {
	id: "orange",
	name: "Orange",
	tags: "fruit citrus half",
	outline: 1.2,
	parts: [
		{ part: "ball", of: "light", shade: 1.4, at: [-3, 7.5], size: [14, 15] },
		{ part: "pixels", at: [-1, 12], of: "leaf", rows: ["...56", "3.566", "443.."] },
		{ part: "ball", of: "light", shade: 1.6, at: [6, 5.5], size: [12, 11] },
		{
			part: "pixels",
			at: [6, 1],
			key: { w: ["light", 7], o: ["light", 2.4] },
			rows: [
				"..wwwwww..",
				".wooowooow",
				"wowooowoow",
				"woowwwwooow",
				"wooowwooow",
				"wwwwowwwww",
				"woooowooow",
				".woowoowow",
				"..wwwwww..",
			],
		},
	],
};
