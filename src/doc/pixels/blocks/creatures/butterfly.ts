import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BUTTERFLY: IBlockRecipe = {
	id: "butterfly",
	name: "Butterfly",
	tags: "insect animal garden wings moth",
	outline: 0,
	floats: true,
	bobs: 2,
	picks: { wing: "brick|cloth|light|bloom|water" },
	parts: [
		{
			part: "pixels",
			of: "$wing",
			shade: 4.4,
			rows: [
				".kkk...k.k...kkk.",
				"k444k..k.k..k444k",
				"k4554k..k..k4554k",
				"k44554k.k.k45544k",
				".k44w54kkk45w44k.",
				".k444444k444444k.",
				"..kk4444k4444kk..",
				"...k3344k4433k...",
				"..k33w34k43w33k..",
				"..k33334k43333k..",
				"...k333k.k333k...",
				"....kkk...kkk....",
			],
			key: { k: ["metal", 1], w: ["stone", 7] },
		},
	],
};
