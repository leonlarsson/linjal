import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PARKING_METER: IBlockRecipe = {
	id: "parking-meter",
	name: "Parking meter",
	tags: "coin street car",
	outline: 0.9,
	parts: [
		{ part: "tube", of: "metal", shade: 3, size: [2, 16] },
		{ part: "box", of: "metal", shade: 2.6, size: [5, 2] },
		{ part: "box", of: "metal", shade: 4, at: [0, 13], size: [9, 7], round: 1 },
		{ part: "ball", of: "metal", shade: 4.4, at: [0, 20], size: [9, 9] },
		{ part: "ball", of: "stone", shade: 7, at: [0, 20], size: [6, 6], keeps: "top" },
		{ part: "bar", of: "bloom", shade: 3, from: [0, 20], to: [2, 22] },
		{ part: "box", of: "metal", shade: 0.6, at: [0, 15], size: [1, 3] },
		{ part: "box", of: "light", shade: 5, at: [3, 16], size: [1, 1] },
	],
};
