import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WASH_BASIN: IBlockRecipe = {
	id: "wash-basin",
	name: "Wash basin",
	tags: "sink bathroom tap",
	outline: 0.8,
	parts: [
		{ part: "tube", of: "stone", shade: 5.4, size: [8, 11], top: 6 },
		{ part: "ball", of: "stone", shade: 6, at: [0, 14], size: [22, 12], keeps: "bottom" },
		{ part: "box", of: "stone", shade: 6.4, at: [0, 13], size: [24, 3], round: 1 },
		{
			part: "pixels",
			at: [0, 16],
			of: "metal",
			rows: ["....555...", "...55.55..", "...55..5..", "44.55...44", "445555..44"],
		},
	],
};
