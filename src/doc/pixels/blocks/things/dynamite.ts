import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const DYNAMITE: IBlockRecipe = {
	id: "dynamite",
	name: "Dynamite",
	tags: "explosive tnt sticks fuse",
	outline: 1,
	lamp: { at: [4, 18], reach: 14 },
	parts: [
		{
			part: "tube",
			of: "brick",
			shade: 3.6,
			at: [-5, 0],
			size: [5, 13],
			repeat: { times: 3, by: [5, 0] },
		},
		{ part: "box", of: "metal", shade: 1.6, at: [0, 5], size: [16, 3] },
		{ part: "box", of: "sand", shade: 5.4, at: [0, 3], size: [7, 7], isFlat: true },
		{
			part: "pixels",
			at: [0, 4],
			of: "wood",
			rows: ["1...1", ".1.1.", "..1..", ".1.1.", "1...1"],
		},
		{ part: "bar", of: "sand", shade: 5, from: [0, 13], to: [4, 17], thick: 1 },
		{ part: "pixels", at: [5, 16], of: "light", glows: true, rows: [".6.", "676", ".6."] },
	],
};
