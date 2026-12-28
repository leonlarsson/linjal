import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BEE: IBlockRecipe = {
	id: "bee",
	name: "Bee",
	tags: "insect bumblebee honey animal garden",
	outline: 0.3,
	floats: true,
	bobs: 2,
	parts: [
		{
			part: "pixels",
			of: "light",
			shade: 4.6,
			rows: [
				"...ss...ss....",
				"..ssss.ssss...",
				"..sssssssss...",
				"...sssssss..k.",
				"....sssss..k..",
				"...kk44kk444..",
				".k4kk44kk4444.",
				"kk4kk44kk44k4.",
				".k4kk44kk4444.",
				"...kk33kk333..",
				"....k.k..k....",
			],
			key: { k: ["metal", 0.6], s: ["sky", 7] },
		},
	],
};
