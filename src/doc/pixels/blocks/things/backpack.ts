import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BACKPACK: IBlockRecipe = {
	id: "backpack",
	name: "Backpack",
	tags: "bag hike school travel",
	outline: 1,
	picks: { bag: "leaf|brick|cloth" },
	parts: [
		{ part: "bar", of: "sand", shade: 4.6, from: [-7, 18], to: [7, 18], thick: 5 },
		{
			part: "pixels",
			at: [0, 16],
			of: "wood",
			rows: ["2......2", "2......2", "2......2", "2......2", "2......2"],
		},
		{ part: "box", of: "$bag", shade: 3.8, size: [16, 17], round: 4 },
		{ part: "ball", of: "$bag", shade: 4.8, at: [0, 11], size: [16, 13], keeps: "top" },
		{ part: "box", of: "$bag", shade: 4.8, at: [0, 9], size: [16, 3], isFlat: true },
		{ part: "box", of: "$bag", shade: 4.6, at: [0, 1], size: [10, 6], round: 1 },
		{ part: "box", of: "wood", shade: 3, at: [-4, 6], size: [2, 7], isMirrored: true },
		{ part: "box", of: "light", shade: 5.4, at: [-4, 6], size: [2, 2], isMirrored: true },
	],
};
