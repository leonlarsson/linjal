import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const OUTHOUSE: IBlockRecipe = {
	id: "outhouse",
	name: "Outhouse",
	tags: "privy toilet shed moon farm",
	outline: 0.4,
	parts: [
		{ part: "box", texture: "boards", size: [16, 24] },
		{
			part: "shape",
			texture: "shingles",
			of: "wood|stone",
			points: [
				[-11, 20],
				[-10, 25],
				[11, 29],
				[11, 23],
			],
			faces: [0, -0.4],
		},
		{ part: "box", of: "wood", shade: 2, size: [12, 19] },
		{ part: "box", of: "wood", texture: "boards", shade: 4.6, size: [10, 18], isFlat: true },
		{ part: "pixels", at: [0, 11], of: "wood", rows: [".00", "00.", "00.", ".00"] },
		{ part: "box", of: "metal", shade: 2, at: [4, 8], size: [1, 2], isFlat: true },
		{ part: "fronds", of: "leaf", at: [-8, 0], count: 5, length: 5, isMirrored: true },
	],
};
