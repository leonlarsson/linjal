import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLATE_STACK: IBlockRecipe = {
	id: "plate-stack",
	name: "Stack of plates",
	tags: "dishes china",
	about: "Three white plates with a colored rim, one on the other.",
	outline: 0.7,
	picks: { rim: "cloth|brick|leaf" },
	parts: [
		{
			part: "pixels",
			of: "stone",
			key: { r: ["$rim", 4] },
			rows: [
				"..66666666..",
				"r5555555555r",
				"..rrrrrrrr..",
				"r5555555555r",
				"..rrrrrrrr..",
				"r5555555555r",
				"...444444...",
			],
		},
	],
};
