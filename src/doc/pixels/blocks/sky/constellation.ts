import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CONSTELLATION: IBlockRecipe = {
	id: "constellation",
	name: "Constellation",
	tags: "sky night stars lines zodiac",
	floats: true,
	parts: [
		{ part: "bar", of: "cloth", shade: 4, glows: true, from: [-23, 26], to: [-10, 22] },
		{ part: "bar", of: "cloth", shade: 4, glows: true, from: [-10, 22], to: [0, 14] },
		{ part: "bar", of: "cloth", shade: 4, glows: true, from: [0, 14], to: [3, 3] },
		{ part: "bar", of: "cloth", shade: 4, glows: true, from: [3, 3], to: [21, 2] },
		{ part: "bar", of: "cloth", shade: 4, glows: true, from: [21, 2], to: [19, 15] },
		{ part: "bar", of: "cloth", shade: 4, glows: true, from: [19, 15], to: [0, 14] },
		{ part: "pixels", of: "light", glows: true, at: [-23, 25], rows: [".6.", "677", ".6."] },
		{ part: "pixels", of: "light", glows: true, at: [-10, 21], rows: [".6.", "676", ".6."] },
		{
			part: "pixels",
			of: "light",
			glows: true,
			at: [0, 11],
			rows: ["..5..", "..6..", "56765", "..6..", "..5.."],
		},
		{ part: "pixels", of: "light", glows: true, at: [3, 2], rows: [".6.", "676", ".6."] },
		{
			part: "pixels",
			of: "light",
			glows: true,
			at: [20, 0],
			rows: ["..5..", "..6..", "56765", "..6..", "..5.."],
		},
		{ part: "pixels", of: "light", glows: true, at: [18, 14], rows: [".6.", "676", ".6."] },
	],
};
