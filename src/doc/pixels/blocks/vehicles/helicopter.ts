import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HELICOPTER: IBlockRecipe = {
	id: "helicopter",
	name: "Helicopter",
	tags: "chopper fly sky flight rotor rescue",
	outline: 0.6,
	floats: true,
	bobs: 1,
	picks: { paint: "brick|cloth|light|leaf|stone" },
	parts: [
		{ part: "box", of: "metal", shade: 3, at: [2, 24], size: [2, 4] },
		{ part: "box", of: "metal", shade: 4.6, at: [2, 28], size: [50, 1] },
		{
			part: "shape",
			of: "$paint",
			shade: 3.6,
			points: [
				[-8, 20],
				[-32, 17],
				[-32, 15],
				[-8, 10],
			],
		},
		{
			part: "shape",
			of: "$paint",
			points: [
				[-34, 24],
				[-30, 24],
				[-27, 16],
				[-32, 14],
			],
		},
		{ part: "bar", of: "metal", shade: 5, from: [-35, 13], to: [-29, 21] },
		{ part: "bar", of: "metal", shade: 5, from: [-35, 21], to: [-29, 13] },
		{ part: "ball", of: "$paint", at: [2, 15], size: [30, 19] },
		{ part: "ball", of: "sky", shade: 5, at: [9, 16], size: [16, 14], keeps: "right" },
		{ part: "bar", of: "sky", shade: 7, from: [12, 15], to: [14, 19] },
		{ part: "box", of: "sky", shade: 5, at: [3, 14], size: [8, 7], isFlat: true },
		{ part: "box", of: "$paint", shade: 5.2, at: [-5, 10], size: [13, 2], isFlat: true },
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [-4, 7],
			to: [-6, 2],
			repeat: { times: 2, by: [12, 0] },
		},
		{ part: "bar", of: "metal", shade: 4, from: [-12, 2], to: [15, 2], thick: 2 },
		{ part: "bar", of: "metal", shade: 4, from: [15, 2], to: [18, 4] },
	],
};
