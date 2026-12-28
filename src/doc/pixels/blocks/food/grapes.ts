import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const GRAPES: IBlockRecipe = {
	id: "grapes",
	name: "Grapes",
	tags: "fruit purple green wine",
	outline: 1.2,
	picks: { grape: "cloth|cloth|leaf" },
	parts: [
		{ part: "bar", of: "wood", shade: 4, from: [0, 13], to: [2, 18], thick: 1 },
		{
			part: "shape",
			of: "$grape",
			shade: 0.6,
			points: [
				[-8, 14],
				[8, 14],
				[8, 9],
				[2, 1],
				[-2, 1],
				[-8, 9],
			],
		},
		{
			part: "pixels",
			at: [0, 0],
			of: "$grape",
			rows: [
				".34..34..34..34.",
				"3456345634563456",
				"2345234523452345",
				".23434.34.34.23.",
				"..345634563456..",
				"..234523452345..",
				"...23..34..23...",
				"....34563456....",
				"....23452345....",
				".....23.34......",
				"......3456......",
				"......2345......",
				".......23.......",
			],
		},
		{ part: "pixels", at: [-3, 13], of: "leaf", rows: [".45.5.", "445566", ".4455."] },
	],
};
