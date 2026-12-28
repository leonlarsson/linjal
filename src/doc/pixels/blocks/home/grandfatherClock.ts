import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GRANDFATHER_CLOCK: IBlockRecipe = {
	id: "grandfather-clock",
	name: "Grandfather clock",
	tags: "time tall pendulum hall",
	outline: 0.9,
	parts: [
		{ part: "box", of: "wood", shade: 4.2, size: [15, 6] },
		{ part: "box", of: "wood", shade: 3.6, at: [0, 6], size: [11, 18] },
		{ part: "box", of: "wood", shade: 4.4, at: [0, 23], size: [15, 14] },
		{ part: "ball", of: "wood", shade: 4.8, at: [0, 37], size: [15, 9], keeps: "top" },
		{ part: "ball", of: "light", shade: 5, at: [0, 42], size: [4, 4] },
		{ part: "ball", of: "light", shade: 4, at: [0, 30], size: [12, 12] },
		{ part: "ball", of: "stone", shade: 6.6, at: [0, 30], size: [10, 10] },
		{
			part: "pixels",
			at: [0, 27],
			of: "metal",
			rows: ["...1....", "...1....", "...1....", "...11...", ".....1.."],
		},
		{ part: "box", of: "metal", shade: 1.4, at: [0, 8], size: [7, 14], isFlat: true },
		{ part: "box", of: "light", shade: 4.4, at: [0, 13], size: [1, 9] },
		{ part: "ball", of: "light", shade: 5, at: [0, 12], size: [5, 5] },
	],
};
