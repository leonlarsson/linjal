import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLATFORM_WOOD: IBlockRecipe = {
	id: "platform-wood",
	name: "Wooden platform",
	tags: "ledge jump game floating shelf",
	floats: true,
	outline: 0.6,
	parts: [
		{
			part: "bar",
			of: "wood",
			shade: 2.8,
			from: [-13, 1],
			to: [-8, 6],
			thick: 2,
			isMirrored: true,
		},
		{ part: "tube", of: "wood", shade: 3, at: [-13, 0], size: [3, 7], isMirrored: true },
		{ part: "box", texture: "planks", at: [0, 5], size: [32, 5] },
		{ part: "box", of: "wood", shade: 5.4, at: [0, 9], size: [34, 2] },
	],
};
