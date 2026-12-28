import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HELMET: IBlockRecipe = {
	id: "helmet",
	name: "Helmet",
	tags: "knight armor plume",
	outline: 1.2,
	parts: [
		{
			part: "pixels",
			at: [-3, 9],
			of: "bloom",
			rows: [
				"....55555..",
				"..445555555",
				".4444555555",
				"4444.44444.",
				"444........",
				"44.........",
				"44.........",
			],
		},
		{
			part: "pixels",
			of: "metal",
			rows: [
				".....3456....",
				"...33456666..",
				"..3334566677.",
				".333345666677",
				".333345666677",
				".333345666666",
				".300000000005",
				".333345666666",
				".333346060666",
				"..33345666665",
				"..3334606065.",
				"...33456665..",
				"....344555...",
			],
		},
	],
};
