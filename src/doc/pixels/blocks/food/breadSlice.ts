import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BREAD_SLICE: IBlockRecipe = {
	id: "bread-slice",
	name: "Slice of bread",
	tags: "toast butter",
	outline: 1.3,
	parts: [
		{ part: "ball", of: "wood", shade: 4, at: [0, 10], size: [16, 8] },
		{ part: "box", of: "wood", shade: 4, size: [14, 10], round: 1 },
		{ part: "ball", of: "sand", shade: 5.4, at: [0, 10], size: [14, 5], texture: "sand" },
		{ part: "box", of: "sand", shade: 5.4, at: [0, 1], size: [12, 9], isFlat: true },
		{ part: "pixels", at: [0, 4], of: "light", rows: ["66666", "55556", "55556", "44445"] },
	],
};
