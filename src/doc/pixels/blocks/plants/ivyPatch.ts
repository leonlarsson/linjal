import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const IVY_PATCH: IBlockRecipe = {
	id: "ivy-patch",
	name: "Ivy",
	tags: "creeper wall climbing leaves",
	parts: [
		{ part: "bar", of: "wood", shade: 2.4, from: [-3, 0], to: [-9, 32], thick: 1, sag: 3 },
		{ part: "bar", of: "wood", shade: 2.4, from: [-3, 4], to: [9, 32], thick: 1, sag: 3 },
		{ part: "crown", of: "leaf", shade: 3.8, at: [-4, 32], size: [27, 15], leaf: 2 },
		{ part: "crown", of: "leaf", shade: 4.2, at: [9, 27], size: [17, 17], leaf: 2 },
		{ part: "crown", of: "leaf", shade: 3.8, at: [-6, 22], size: [19, 18], leaf: 2 },
		{ part: "crown", of: "leaf", shade: 4, at: [[-6, -3], 12], size: [14, 17], leaf: 2 },
		{ part: "crown", of: "leaf", shade: 4.2, at: [[9, 11], 16], size: [8, 13], leaf: 1 },
		{
			part: "pixels",
			of: "leaf",
			at: [
				[-14, 14],
				[4, 36],
			],
			rows: ["5.5", "454", ".4."],
			repeat: { times: 9, by: [0, 0] },
		},
	],
};
