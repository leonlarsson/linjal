import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOT_AIR_BALLOON: IBlockRecipe = {
	id: "hot-air-balloon",
	name: "Hot-air balloon",
	tags: "fly basket sky float flight",
	outline: 0.3,
	floats: true,
	bobs: 1,
	picks: { balloon: "bloom|cloth|leaf|water", stripes: "light|sand|stone" },
	lamp: { at: [0, 13], reach: 14 },
	parts: [
		{
			part: "shape",
			of: "$balloon",
			shade: 3.4,
			points: [
				[-15, 30],
				[15, 30],
				[5, 15],
				[-5, 15],
			],
		},
		{ part: "ball", of: "$balloon", at: [0, 38], size: [40, 40] },
		{ part: "ball", of: "$stripes", shade: 4.6, at: [0, 38], size: [28, 40] },
		{
			part: "shape",
			of: "$stripes",
			shade: 4,
			points: [
				[-10, 27],
				[10, 27],
				[3, 15],
				[-3, 15],
			],
		},
		{ part: "ball", of: "$balloon", shade: 4.4, at: [0, 38], size: [14, 40] },
		{
			part: "shape",
			of: "$balloon",
			shade: 3.8,
			points: [
				[-5, 26],
				[5, 26],
				[2, 15],
				[-2, 15],
			],
		},
		{ part: "box", of: "$stripes", shade: 3, at: [0, 14], size: [10, 2] },
		{ part: "flame", at: [0, 9], size: [4, 6] },
		{ part: "bar", of: "wood", shade: 3, from: [-4, 7], to: [-5, 15], isMirrored: true },
		{ part: "box", texture: "wicker", shade: 4.4, size: [11, 8], round: 1 },
		{ part: "box", of: "wood", shade: 3, at: [0, 7], size: [12, 1] },
	],
};
