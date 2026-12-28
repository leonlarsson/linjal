import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GLOWING_MUSHROOMS: IBlockRecipe = {
	id: "glowing-mushrooms",
	name: "Glowing mushrooms",
	tags: "cave magic blue light fungus",
	lamp: { at: [0, 13], reach: 34 },
	parts: [
		{
			part: "pixels",
			of: "water",
			rows: [
				"......55555.........",
				"....556677655.......",
				"...55667777665......",
				"..5566677776655.....",
				"..5556666666555.....",
				"...4a4a4a4a44...555.",
				"......s6s......56765",
				"......s6s.....556665",
				".555..s6s......4a4a.",
				"56765.s6s.......s6..",
				"4a4a4.s6s.......s6..",
				"..s6..s6s.......s6..",
			],
			key: {
				"4": ["water", 4, true],
				"5": ["water", 5, true],
				"6": ["water", 6, true],
				"7": ["water", 7, true],
				a: ["cloth", 3, true],
				s: ["water", 3],
			},
		},
		{
			part: "pixels",
			at: [
				[-10, 10],
				[13, 20],
			],
			rows: ["7"],
			of: "water",
			glows: true,
			repeat: { times: 5, by: [0, 0] },
		},
	],
};
