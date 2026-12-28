import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WINDOW_SHOP: IBlockRecipe = {
	id: "window-shop",
	name: "Shop window",
	tags: "store display glass front",
	floats: true,
	picks: { paint: "leaf|cloth|brick|wood" },
	parts: [
		{ part: "box", of: "$paint", shade: 3, size: [30, 20] },
		{ part: "box", of: "light", shade: 4.6, glows: true, at: [0, 5], size: [26, 12] },
		{ part: "box", of: "wood", shade: 3.4, at: [0, 9], size: [26, 1], isFlat: true },
		{
			part: "pixels",
			at: [0, 5],
			rows: [
				"..c...b...w..bb..c....",
				".ccc.bbb..w..bb.ccc...",
				"......................",
				"......................",
				".b...cc..www..c...bb..",
				"bbb..cc..www.ccc..bb.b",
				"bbb.cccc.www.ccc.bbbbb",
			],
			key: { c: ["cloth", 3], b: ["brick", 3], w: ["sky", 6] },
		},
		{ part: "box", of: "wood", shade: 3.4, at: [0, 10], size: [26, 1], isFlat: true },
		{
			part: "box",
			of: "$paint",
			shade: 3,
			at: [-5, 5],
			size: [1, 12],
			isFlat: true,
			isMirrored: true,
		},
		{
			part: "shape",
			of: "sky",
			shade: 6.6,
			points: [
				[-13, 11],
				[-7, 17],
				[-5, 17],
				[-13, 9],
			],
		},
		{ part: "box", of: "$paint", shade: 4.6, size: [32, 2] },
		{ part: "box", of: "$paint", shade: 4.6, at: [0, 18], size: [32, 3] },
	],
};
