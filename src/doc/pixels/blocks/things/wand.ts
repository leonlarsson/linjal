import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WAND: IBlockRecipe = {
	id: "wand",
	name: "Magic wand",
	tags: "fairy star spell",
	outline: 1.2,
	lamp: { at: [4, 12], reach: 16 },
	parts: [
		{ part: "bar", of: "cloth", shade: 4.6, from: [-6, 1], to: [3, 10], thick: 2 },
		{
			part: "pixels",
			at: [4, 7],
			of: "light",
			glows: true,
			rows: [
				".....6.....",
				"....567....",
				"....567....",
				"55556777666",
				".555677766.",
				"..5567776..",
				"..5556666..",
				".5555.6666.",
				".55.....66.",
			],
		},
		{ part: "pixels", at: [-4, 11], of: "light", glows: true, rows: [".6.", "676", ".6."] },
	],
};
