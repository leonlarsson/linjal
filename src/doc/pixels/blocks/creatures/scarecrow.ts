import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SCARECROW: IBlockRecipe = {
	id: "scarecrow",
	name: "Scarecrow",
	tags: "farm field straw crows halloween",
	outline: 0.6,
	picks: { shirt: "brick|cloth|leaf", trousers: "cloth|wood|earth" },
	parts: [
		{ part: "tube", of: "wood", shade: 3, size: [2, 24] },
		{
			part: "pixels",
			of: "light",
			shade: 3.4,
			at: [-14, 15],
			rows: ["4..", ".44", "444", ".44", "4.."],
			isMirrored: true,
		},
		{ part: "bar", of: "$shirt", from: [-13, 18], to: [13, 18], thick: 5 },
		{ part: "box", of: "$shirt", at: [0, 11], size: [10, 9] },
		{ part: "box", of: "light", shade: 4, at: [-3, 13], size: [3, 3], isFlat: true },
		{ part: "box", of: "$trousers", shade: 3, at: [-3, 4], size: [5, 8] },
		{ part: "box", of: "$trousers", shade: 3, at: [3, 4], size: [5, 8] },
		{ part: "pixels", of: "light", shade: 3.4, at: [0, 2], rows: ["4444..4444", "4.4.4.4.44"] },
		{ part: "box", of: "sand", shade: 3.4, at: [0, 11], size: [11, 1] },
		{ part: "ball", of: "sand", shade: 5, at: [0, 24], size: [10, 10] },
		{
			part: "pixels",
			of: "metal",
			shade: 0,
			at: [0, 21],
			rows: ["4....4", "......", "4.44.4", ".4..4."],
		},
		{ part: "pixels", of: "light", shade: 3, at: [0, 19], rows: ["4.4444.4", ".4.44.4."] },
		{ part: "ball", of: "wood", shade: 3.4, at: [0, 28], size: [20, 4] },
		{ part: "tube", of: "wood", shade: 3.6, at: [0, 28], size: [10, 7], top: 4, lean: 3 },
		{ part: "box", of: "brick", at: [0, 29], size: [10, 1] },
	],
};
