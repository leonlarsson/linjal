import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HEDGE_ARCH: IBlockRecipe = {
	id: "hedge-arch",
	name: "Hedge arch",
	tags: "garden gate topiary entrance",
	parts: [
		{
			part: "box",
			of: "leaf",
			shade: 3.4,
			texture: "leaves",
			at: [-14, 0],
			size: [9, 24],
			isMirrored: true,
		},
		{
			part: "ring",
			of: "leaf",
			shade: 3.6,
			texture: "leaves",
			at: [0, 22],
			size: [37, 34],
			thick: 9,
			from: 0,
			to: 180,
		},
		{
			part: "crown",
			of: "bloom",
			shade: 5,
			at: [
				[-13, 13],
				[30, 36],
			],
			size: [5, 4],
			leaf: 1,
			repeat: { times: 4, by: [0, 0] },
		},
		{
			part: "crown",
			of: "bloom",
			shade: 5,
			at: [-14, [6, 24]],
			size: [5, 4],
			leaf: 1,
			repeat: { times: 2, by: [0, 0] },
		},
		{
			part: "crown",
			of: "bloom",
			shade: 5,
			at: [14, [6, 24]],
			size: [5, 4],
			leaf: 1,
			repeat: { times: 2, by: [0, 0] },
		},
	],
};
