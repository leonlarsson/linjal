import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const IRON_GATE: IBlockRecipe = {
	id: "iron-gate",
	name: "Iron gate",
	tags: "mansion estate park grand pillars",
	parts: [
		{
			part: "box",
			of: "metal",
			shade: 2,
			at: [0, 3],
			size: [30, 1],
			repeat: { times: 2, by: [0, 14] },
		},
		{ part: "bar", of: "metal", shade: 2, from: [-13.5, 1], to: [-13.5, 22], isMirrored: true },
		{ part: "bar", of: "metal", shade: 2, from: [-10.5, 1], to: [-10.5, 24], isMirrored: true },
		{ part: "bar", of: "metal", shade: 2, from: [-7.5, 1], to: [-7.5, 26], isMirrored: true },
		{ part: "bar", of: "metal", shade: 2, from: [-4.5, 1], to: [-4.5, 28], isMirrored: true },
		{ part: "box", of: "metal", shade: 2.6, at: [0, 1], size: [4, 28] },
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [-15, 20],
			to: [0, 28],
			sag: -2,
			thick: 1.6,
			isMirrored: true,
		},
		{ part: "ring", of: "light", shade: 4.6, at: [-7, 10], size: [7, 7], isMirrored: true },
		{ part: "ball", of: "light", shade: 5, at: [0, 31], size: [4, 4] },
		{ part: "box", texture: "stone-blocks", at: [-19, 0], size: [9, 25], isMirrored: true },
		{ part: "box", of: "stone", shade: 5.4, at: [-19, 25], size: [13, 3], isMirrored: true },
		{ part: "ball", of: "stone", shade: 5, at: [-19, 31], size: [8, 8], isMirrored: true },
	],
};
