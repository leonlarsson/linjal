import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const REDWOOD: IBlockRecipe = {
	id: "redwood",
	name: "Redwood",
	tags: "sequoia giant tall forest",
	parts: [
		{ part: "tube", of: "brick", shade: 2.6, size: [16, 6], top: 10 },
		{ part: "tube", of: "brick", shade: 2.8, texture: "bark", size: [11, 78], top: 3 },
		{ part: "crown", of: "pine", shade: 4, at: [[-9, -6], 36], size: [14, 8] },
		{ part: "crown", of: "pine", shade: 4, at: [[6, 9], 43], size: [15, 9] },
		{ part: "crown", of: "pine", shade: 4, at: [-6, 52], size: [16, 10] },
		{ part: "crown", of: "pine", shade: 4, at: [5, 60], size: [17, 11] },
		{ part: "crown", of: "pine", shade: 4.2, at: [-3, 69], size: [15, 12] },
		{ part: "crown", of: "pine", shade: 4.4, at: [1, 78], size: [9, 13] },
	],
};
