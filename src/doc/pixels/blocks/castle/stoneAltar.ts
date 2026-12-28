import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const STONE_ALTAR: IBlockRecipe = {
	id: "stone-altar",
	name: "Altar",
	tags: "ritual sacrifice candles temple shrine cloth",
	outline: 0.5,
	lamp: { at: [0, 20], reach: 26 },
	picks: { cloth: "bloom|cloth|brick" },
	parts: [
		{ part: "box", texture: "stone-blocks", at: [0, 2], size: [28, 11] },
		{ part: "box", of: "stone", shade: 4.6, size: [34, 3] },
		{ part: "box", of: "stone", shade: 5.4, at: [0, 12], size: [36, 3], faces: [0, -0.2] },
		{ part: "box", of: "$cloth", shade: 3.8, at: [0, 5], size: [12, 10] },
		{ part: "box", of: "light", shade: 4.6, at: [0, 5], size: [12, 1], isFlat: true },
		{
			part: "pixels",
			of: "light",
			shade: 4.6,
			at: [0, 7],
			rows: [".44.", "4444", "4444", ".44."],
		},
		{
			part: "pixels",
			of: "stone",
			at: [-13, 15],
			rows: ["f", "y", "6", "6", "5", "6", "6"],
			key: { f: ["light", 4, true], y: ["light", 7, true] },
			isMirrored: true,
		},
		{
			part: "pixels",
			of: "stone",
			at: [-10, 15],
			rows: ["f", "y", "6", "5", "6"],
			key: { f: ["light", 4, true], y: ["light", 7, true] },
			isMirrored: true,
		},
		{
			part: "pixels",
			of: "light",
			at: [0, 15],
			rows: ["5444446", ".54446.", "..444..", "...4...", "..345.."],
		},
	],
};
