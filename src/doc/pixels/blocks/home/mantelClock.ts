import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MANTEL_CLOCK: IBlockRecipe = {
	id: "mantel-clock",
	name: "Mantel clock",
	tags: "time small table",
	outline: 0.8,
	parts: [
		{ part: "box", of: "wood", shade: 3.6, size: [10, 2] },
		{ part: "ball", of: "wood", shade: 4.2, at: [0, 5], size: [9, 9] },
		{ part: "ball", of: "stone", shade: 6.6, at: [0, 5], size: [6, 6] },
		{ part: "pixels", at: [0, 5], of: "metal", rows: ["1.", "11"] },
	],
};
