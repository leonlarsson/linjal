import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GUTTER: IBlockRecipe = {
	id: "gutter",
	name: "Gutter",
	tags: "drainpipe downspout rain roof",
	floats: true,
	parts: [
		{ part: "box", of: "metal", shade: 4.4, at: [0, 29], size: [32, 4] },
		{ part: "box", of: "metal", shade: 5.4, at: [0, 32], size: [34, 1] },
		{ part: "bar", of: "metal", shade: 4, from: [12, 29], to: [9, 24], thick: 4 },
		{ part: "tube", of: "metal", shade: 4.2, at: [9, 3], size: [4, 22] },
		{ part: "bar", of: "metal", shade: 4.2, from: [9, 4], to: [13, 1], thick: 4 },
		{
			part: "box",
			of: "metal",
			shade: 2.4,
			at: [9, 8],
			size: [6, 2],
			repeat: { times: 2, by: [0, 11] },
		},
	],
};
