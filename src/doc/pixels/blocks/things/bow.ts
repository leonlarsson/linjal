import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BOW: IBlockRecipe = {
	id: "bow",
	name: "Bow",
	tags: "archer weapon string arrow",
	outline: 1.1,
	parts: [
		{ part: "bar", of: "sand", shade: 7, from: [-3, 1], to: [-3, 21], thick: 1 },
		{
			part: "ring",
			of: "wood",
			shade: 4.4,
			at: [-3, 11],
			size: [20, 21],
			thick: 2.4,
			from: -90,
			to: 90,
		},
		{ part: "box", of: "brick", shade: 3.6, at: [6, 8], size: [4, 6] },
		{ part: "bar", of: "wood", shade: 5, from: [-9, 11], to: [11, 11], thick: 1 },
		{ part: "pixels", at: [12, 9], of: "metal", rows: ["5..", "566", "566", "5.."] },
		{ part: "pixels", at: [-9, 9], of: "bloom", rows: ["55..", ".55.", ".44.", "44.."] },
	],
};
