import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BRIDGE_WOOD: IBlockRecipe = {
	id: "bridge-wood",
	name: "Wooden bridge",
	tags: "footbridge arched river planks",
	outline: 0.5,
	parts: [
		{ part: "bar", of: "wood", shade: 3.4, from: [-28, 16], to: [28, 16], sag: -6, thick: 2 },
		{ part: "tube", of: "wood", shade: 3.6, at: [-28, 3], size: [3, 15], isMirrored: true },
		{ part: "tube", of: "wood", shade: 3.6, at: [-14, 7], size: [2, 15], isMirrored: true },
		{ part: "tube", of: "wood", shade: 3.6, at: [0, 9], size: [2, 15] },
		{ part: "bar", of: "wood", shade: 2.6, from: [-34, 0], to: [34, 0], sag: -7, thick: 4 },
		{
			part: "bar",
			of: "wood",
			shade: 5,
			texture: {
				layout: { kind: "rows", heights: [4], widths: [99] },
				isTurned: true,
				joint: 2,
			},
			from: [-34, 2],
			to: [34, 2],
			sag: -7,
			thick: 4,
		},
		{ part: "bar", of: "wood", shade: 4.8, from: [-30, 18], to: [30, 18], sag: -6, thick: 3 },
	],
};
