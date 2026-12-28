import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const LETTER: IBlockRecipe = {
	id: "letter",
	name: "Letter",
	tags: "mail envelope post love",
	outline: 1.1,
	parts: [
		{ part: "box", of: "sand", shade: 5.4, size: [18, 12], isFlat: true },
		{
			part: "shape",
			of: "sand",
			shade: 6.4,
			points: [
				[-9, 12],
				[9, 12],
				[1, 5],
				[-1, 5],
			],
		},
		{
			part: "bar",
			of: "sand",
			shade: 3,
			from: [-9, 11],
			to: [0, 5],
			thick: 1,
			isMirrored: true,
		},
		{
			part: "bar",
			of: "sand",
			shade: 4,
			from: [-8, 1],
			to: [-3, 6],
			thick: 1,
			isMirrored: true,
		},
		{ part: "pixels", at: [0, 4], of: "bloom", rows: ["55.55", "45555", ".445.", "..4.."] },
	],
};
