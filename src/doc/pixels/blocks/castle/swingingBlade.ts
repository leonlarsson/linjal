import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SWINGING_BLADE: IBlockRecipe = {
	id: "swinging-blade",
	name: "Swinging axe",
	tags: "trap pendulum blade danger dungeon game",
	floats: true,
	outline: 0.6,
	swings: 9,
	parts: [
		{ part: "tube", of: "wood", shade: 3.6, at: [0, 8], size: [3, 32] },
		{ part: "box", of: "metal", shade: 2.4, at: [0, 11], size: [5, 5] },
		{ part: "ball", of: "metal", shade: 4.6, at: [0, 11], size: [30, 22], keeps: "bottom" },
		{ part: "ball", of: "metal", shade: 3, at: [0, 13], size: [24, 18], keeps: "bottom" },
		{ part: "box", of: "metal", shade: 3, at: [0, 38], size: [8, 4] },
	],
};
