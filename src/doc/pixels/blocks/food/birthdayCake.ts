import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BIRTHDAY_CAKE: IBlockRecipe = {
	id: "birthday-cake",
	name: "Birthday cake",
	tags: "candles party",
	outline: 0.8,
	lamp: { at: [0, 18], reach: 18 },
	parts: [
		{ part: "ball", of: "sky", shade: 5, at: [0, 2], size: [26, 4] },
		{ part: "tube", of: "sand", shade: 4.4, at: [0, 2], size: [20, 9] },
		{ part: "tube", of: "bloom", shade: 4.6, at: [0, 5], size: [20, 1] },
		{ part: "ball", of: "bloom", shade: 5.2, at: [0, 11], size: [20, 5] },
		{
			part: "pixels",
			at: [0, 7],
			of: "bloom",
			rows: [
				"45555555555555555555",
				"44445445555445555555",
				".44..4.5554..555.55.",
				".4......5.....5...5.",
			],
		},
		{
			part: "pixels",
			at: [-6, 11],
			rows: ["f", "y", "c", "s", "c", "s"],
			key: { f: ["light", 4, true], y: ["light", 7, true], c: ["cloth", 5], s: ["sky", 7] },
			repeat: { times: 4, by: [4, 0] },
		},
	],
};
