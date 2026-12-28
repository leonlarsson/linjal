import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CASTLE_TURRET: IBlockRecipe = {
	id: "castle-turret",
	name: "Turret",
	tags: "castle tower round roof corner",
	outline: 0.4,
	picks: { roof: "cloth|brick|pine" },
	parts: [
		{ part: "tube", of: "stone", shade: 3.4, size: [3, 10], top: 16 },
		{ part: "tube", texture: "stone-blocks", at: [0, 9], size: [18, 22] },
		{ part: "tube", of: "stone", shade: 5, at: [0, 9], size: [20, 2] },
		{
			part: "pixels",
			at: [0, 16],
			rows: [".555.", "5lll5", "5lll5", "5lll5", "5lll5", "55555"],
			key: { l: ["light", 5, true] },
		},
		{
			part: "tube",
			of: "$roof",
			texture: "roof-tiles",
			at: [0, 31],
			size: [24, 22],
			top: 1,
			bulge: -1.5,
		},
		{ part: "ball", of: "light", shade: 5, at: [0, 53], size: [4, 4] },
	],
};
