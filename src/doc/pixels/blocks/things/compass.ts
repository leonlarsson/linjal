import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const COMPASS: IBlockRecipe = {
	id: "compass",
	name: "Compass",
	tags: "north needle travel",
	outline: 1.2,
	parts: [
		{ part: "ring", of: "light", shade: 4, at: [0, 16], size: [6, 5], thick: 1 },
		{ part: "ball", of: "light", shade: 4, at: [0, 7.5], size: [16, 15] },
		{ part: "ball", of: "sand", shade: 6, at: [0, 7.5], size: [12, 11] },
		{
			part: "pixels",
			at: [0, 3],
			key: {
				r: ["brick", 3],
				s: ["brick", 5],
				b: ["cloth", 3],
				c: ["cloth", 5],
				n: ["wood", 1],
			},
			rows: [
				"...n....",
				"......s.",
				".....rs.",
				"n...rs..",
				"...nn..n",
				"..bc....",
				".bc.....",
				".b......",
				"....n...",
			],
		},
	],
};
