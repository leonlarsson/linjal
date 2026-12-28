import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const THISTLE: IBlockRecipe = {
	id: "thistle",
	name: "Thistle",
	tags: "purple spiky weed scotland flower",
	sways: 1,
	parts: [
		{
			part: "pixels",
			of: "bloom",
			rows: [
				"...6.5.6.....",
				"..5.565.5....",
				"...56565.....",
				"..4545454....",
				"...43434..5.6",
				"...gkgkg..565",
				"..gkgkgkg.434",
				"...gkgkg..gkg",
				"....ggg...gkg",
				".....g.....g.",
				"k....g..k.g..",
				"kk.k.g.kkgk..",
				".kkkkg.kgk...",
				"...k.gkg.....",
				".k...gg...k..",
				".kkk.g.k.kk..",
				"..kkkgkkkk...",
				"...k.gk.k....",
				".....g.......",
			],
			key: { g: ["pine", 3], k: ["pine", 5] },
		},
	],
};
