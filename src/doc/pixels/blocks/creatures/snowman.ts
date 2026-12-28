import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SNOWMAN: IBlockRecipe = {
	id: "snowman",
	name: "Snowman",
	tags: "winter snow christmas carrot hat",
	outline: 0.5,
	picks: { scarf: "brick|leaf|cloth|bloom" },
	parts: [
		{ part: "bar", of: "wood", shade: 2.4, from: [-7, 14], to: [-15, 19], thick: 1 },
		{ part: "bar", of: "wood", shade: 2.4, from: [7, 14], to: [15, 20], thick: 1 },
		{ part: "bar", of: "wood", shade: 2.4, from: [-12, 17], to: [-13, 21], thick: 1 },
		{ part: "bar", of: "wood", shade: 2.4, from: [12, 18], to: [15, 16], thick: 1 },
		{ part: "ball", of: "sky", shade: 6, at: [0, 6], size: [21, 15] },
		{ part: "ball", of: "sky", shade: 6, at: [0, 15], size: [15, 12] },
		{ part: "ball", of: "sky", shade: 6.2, at: [0, 23], size: [12, 11] },
		{ part: "box", of: "$scarf", at: [0, 18], size: [12, 2], round: 1 },
		{ part: "box", of: "$scarf", shade: 3.4, at: [-3, 13], size: [3, 6] },
		{
			part: "pixels",
			of: "metal",
			shade: 0,
			at: [2, 21],
			rows: ["4...4....", ".........", "..ooooo..", ".........", ".4.4.4..."],
			key: { o: ["light", 2] },
		},
		{
			part: "box",
			of: "metal",
			shade: 0,
			at: [1, 10],
			size: [2, 2],
			repeat: { times: 2, by: [0, 4] },
		},
		{ part: "box", of: "metal", shade: 1.4, at: [0, 27], size: [14, 2] },
		{ part: "box", of: "metal", shade: 1.6, at: [0, 29], size: [9, 6] },
		{ part: "box", of: "$scarf", at: [0, 29], size: [9, 2] },
	],
};
