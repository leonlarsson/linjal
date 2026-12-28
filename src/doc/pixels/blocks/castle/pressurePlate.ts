import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PRESSURE_PLATE: IBlockRecipe = {
	id: "pressure-plate",
	name: "Pressure plate",
	tags: "button switch floor trap game",
	outline: 0.8,
	parts: [
		{ part: "tube", of: "light", shade: 3.4, at: [0, 3], size: [18, 3], top: 16 },
		{ part: "box", of: "light", shade: 5.6, at: [0, 5], size: [16, 1], isFlat: true },
		{ part: "tube", of: "stone", shade: 3.6, size: [26, 4], top: 24 },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 3], size: [24, 1], isFlat: true },
		{ part: "box", of: "light", shade: 3.4, at: [0, 3], size: [18, 1], isFlat: true },
	],
};
