import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COBWEB: IBlockRecipe = {
	id: "cobweb",
	name: "Cobweb",
	tags: "spider web corner dusty halloween attic",
	floats: true,
	parts: [
		{ part: "bar", of: "stone", shade: 4.6, from: [-14, 28], to: [14, 26] },
		{ part: "bar", of: "stone", shade: 4.6, from: [-14, 28], to: [12, 14] },
		{ part: "bar", of: "stone", shade: 4.6, from: [-14, 28], to: [2, 3] },
		{ part: "bar", of: "stone", shade: 4.6, from: [-14, 28], to: [-12, 0] },
		{ part: "bar", of: "stone", shade: 6.4, from: [-6, 27], to: [-7, 24], sag: -0.6 },
		{ part: "bar", of: "stone", shade: 6.4, from: [-7, 24], to: [-10, 21], sag: -0.6 },
		{ part: "bar", of: "stone", shade: 6.4, from: [-10, 21], to: [-13, 20], sag: -0.6 },
		{ part: "bar", of: "stone", shade: 6.4, from: [1, 27], to: [0, 20], sag: -1 },
		{ part: "bar", of: "stone", shade: 6.4, from: [0, 20], to: [-5, 14], sag: -1 },
		{ part: "bar", of: "stone", shade: 6.4, from: [-5, 14], to: [-13, 12], sag: -1 },
		{ part: "bar", of: "stone", shade: 6.4, from: [8, 26], to: [7, 17], sag: -1.4 },
		{ part: "bar", of: "stone", shade: 6.4, from: [7, 17], to: [-1, 8], sag: -1.4 },
		{ part: "bar", of: "stone", shade: 6.4, from: [-1, 8], to: [-12, 5], sag: -1.4 },
		{ part: "bar", of: "stone", shade: 4.6, from: [7, 7], to: [7, 17] },
		{
			part: "pixels",
			of: "metal",
			at: [7, 3],
			rows: ["2..2..2", ".22222.", "2.1r12.", ".22222.", "2..2..2"],
			key: { r: ["bloom", 4] },
		},
	],
};
