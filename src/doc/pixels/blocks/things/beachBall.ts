import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BEACH_BALL: IBlockRecipe = {
	id: "beach-ball",
	name: "Beach ball",
	tags: "play summer toy",
	outline: 1,
	parts: [
		{ part: "ball", of: "stone", shade: 6, at: [0, 7], size: [15, 14] },
		{
			part: "pixels",
			key: { r: ["brick", 4], b: ["cloth", 4], y: ["light", 5] },
			rows: [
				"....rr........",
				"...rrr...yy...",
				"..rrrr...yyyy.",
				".rrrrr..yyyyyy",
				".rrrrr..yyyyyy",
				".rrrrr.yyyyyyy",
				"..rrrr.yyyyy..",
				"...rr..yy.....",
				".........bbb..",
				"...bbbbbbbbbb.",
				"..bbbbbbbbbb..",
				"...bbbbbbbb...",
				"......bb......",
				"..............",
			],
		},
	],
};
