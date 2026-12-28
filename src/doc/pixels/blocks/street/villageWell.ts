import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const VILLAGE_WELL: IBlockRecipe = {
	id: "village-well",
	name: "Well",
	tags: "water wishing bucket stone village",
	outline: 0.5,
	parts: [
		{ part: "box", of: "wood", shade: 4, at: [-9, 8], size: [2, 21], isMirrored: true },
		{ part: "bar", of: "wood", shade: 3.4, from: [-10, 23], to: [12, 23], thick: 2 },
		{ part: "bar", of: "metal", shade: 4, from: [12, 23], to: [12, 19] },
		{ part: "bar", of: "sand", shade: 5, from: [0, 23], to: [0, 17] },
		{ part: "ball", of: "metal", shade: 0.4, at: [0, 11], size: [22, 5] },
		{ part: "tube", of: "wood", shade: 4.6, at: [0, 11], size: [5, 6], top: 7 },
		{ part: "box", of: "metal", shade: 4, at: [0, 14], size: [7, 1] },
		{ part: "tube", texture: "cobbles", size: [24, 10] },
		{
			part: "box",
			of: "stone",
			shade: 5.4,
			at: [0, 9],
			size: [26, 2],
			round: 1,
			faces: [0, -0.3],
		},
		{
			part: "shape",
			texture: "roof-tiles",
			faces: [0.2, -0.5],
			points: [
				[-15, 27],
				[15, 27],
				[6, 38],
				[-6, 38],
			],
		},
		{ part: "box", of: "wood", shade: 4.6, at: [0, 37], size: [14, 2] },
	],
};
