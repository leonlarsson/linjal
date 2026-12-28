import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CASTLE_BANNER: IBlockRecipe = {
	id: "castle-banner",
	name: "Banner",
	tags: "flag heraldry hanging crest cloth royal",
	floats: true,
	outline: 0.6,
	picks: { cloth: "cloth|bloom|brick|leaf" },
	parts: [
		{
			part: "shape",
			of: "$cloth",
			shade: 3.8,
			points: [
				[-7, 28],
				[7, 28],
				[7, 0],
				[0, 6],
				[-7, 0],
			],
			faces: [0.1, 0],
		},
		{
			part: "shape",
			of: "$cloth",
			shade: 2.8,
			points: [
				[-7, 28],
				[-4, 28],
				[-4, 2.6],
				[-7, 0],
			],
		},
		{ part: "bar", of: "light", shade: 4.6, from: [-7, 1], to: [0, 7], isMirrored: true },
		{
			part: "pixels",
			of: "light",
			shade: 4.6,
			at: [0, 13],
			rows: ["4..44..4", "44.44.44", "44444444", "45444454", "44444444", ".333333."],
		},
		{ part: "box", of: "wood", shade: 4, at: [0, 28], size: [20, 2] },
		{ part: "ball", of: "light", shade: 5, at: [-10, 29], size: [4, 4], isMirrored: true },
	],
};
