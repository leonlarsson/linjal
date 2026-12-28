import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ARCH: IBlockRecipe = {
	id: "arch",
	name: "Stone arch",
	tags: "gate passage ruin garden",
	outline: 0.5,
	parts: [
		{
			part: "ring",
			texture: "stone-blocks",
			shade: 4.4,
			at: [0, 22],
			size: [40, 38],
			thick: 8,
			from: 0,
			to: 180,
		},
		{
			part: "ring",
			of: "stone",
			shade: 5.4,
			at: [0, 22],
			size: [28, 26],
			thick: 2,
			from: 0,
			to: 180,
		},
		{ part: "box", texture: "stone-blocks", at: [-16, 0], size: [8, 22], isMirrored: true },
		{ part: "box", of: "stone", shade: 5.4, at: [-16, 20], size: [11, 3], isMirrored: true },
		{ part: "box", of: "stone", shade: 4.6, at: [-16, 0], size: [11, 3], isMirrored: true },
		{
			part: "shape",
			of: "stone",
			shade: 6,
			points: [
				[-4, 43],
				[4, 43],
				[2, 32],
				[-2, 32],
			],
		},
	],
};
