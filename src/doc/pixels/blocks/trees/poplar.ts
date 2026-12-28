import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const POPLAR: IBlockRecipe = {
	id: "poplar",
	name: "Poplar",
	tags: "tall tree avenue lombardy",
	sways: 2,
	parts: [
		{ part: "tube", of: "wood", shade: 3.2, size: [4, 9], top: 3 },
		{ part: "crown", of: "leaf", shade: 3.8, at: [0, 16], size: [[13, 15], 18] },
		{ part: "crown", of: "leaf", shade: 4, at: [0, 26], size: [[14, 15], 22] },
		{ part: "crown", of: "leaf", shade: 4.2, at: [0, 36], size: [[11, 12], 20] },
		{ part: "crown", of: "leaf", shade: 4.4, at: [0, [44, 47]], size: [7, 13], leaf: 1 },
	],
};
