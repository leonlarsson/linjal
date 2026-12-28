import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BILLBOARD: IBlockRecipe = {
	id: "billboard",
	name: "Billboard",
	tags: "advertisement poster hoarding road",
	outline: 0.6,
	picks: { back: "water|bloom|light", hill: "leaf|sand|cloth" },
	parts: [
		{ part: "tube", of: "metal", shade: 2.6, at: [-13, 0], size: [3, 22], isMirrored: true },
		{
			part: "bar",
			of: "metal",
			shade: 2,
			from: [-13, 2],
			to: [13, 16],
			thick: 1,
			isMirrored: true,
		},
		{ part: "box", of: "wood", shade: 5, at: [0, 16], size: [46, 25] },
		{ part: "box", of: "$back", shade: 5, at: [0, 18], size: [42, 21], isFlat: true },
		{ part: "ball", of: "light", shade: 7, at: [11, 32], size: [8, 8] },
		{
			part: "shape",
			of: "$hill",
			shade: 3.4,
			points: [
				[-21, 18],
				[21, 18],
				[21, 24],
				[12, 29],
				[4, 22],
				[-7, 32],
				[-21, 22],
			],
		},
		{ part: "box", of: "stone", shade: 7, at: [-10, 34], size: [16, 2], isFlat: true },
		{ part: "box", of: "metal", shade: 2.4, at: [0, 14], size: [48, 2] },
	],
};
