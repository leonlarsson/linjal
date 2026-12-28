import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const AXE: IBlockRecipe = {
	id: "axe",
	name: "Axe",
	tags: "chop weapon lumberjack tool",
	outline: 1.2,
	parts: [
		{ part: "box", of: "wood", shade: 4.6, at: [3, 0], size: [3, 19], round: 1 },
		{ part: "box", of: "brick", shade: 3.6, at: [3, 1], size: [3, 4] },
		{
			part: "pixels",
			at: [-1, 7],
			of: "metal",
			rows: [
				"...677.......",
				".67775.......",
				".677544......",
				"67754444..55.",
				"6775444444455",
				"6775444444455",
				"6775444444455",
				"67754444..55.",
				".677544......",
				".67775.......",
				"...667.......",
			],
		},
	],
};
