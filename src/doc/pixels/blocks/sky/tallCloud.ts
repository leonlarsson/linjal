import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TALL_CLOUD: IBlockRecipe = {
	id: "tall-cloud",
	name: "Towering cloud",
	tags: "sky cumulus thunderhead summer large",
	floats: true,
	parts: [
		{
			part: "puff",
			of: "sky",
			shade: 5.4,
			at: [[-6, 2], 8],
			size: [
				[30, 34],
				[29, 34],
			],
		},
		{ part: "puff", of: "sky", shade: 5.6, at: [[8, 12], 0], size: [[32, 38], 21] },
		{ part: "puff", of: "sky", shade: 6, at: [-5, 0], size: [[46, 54], 15] },
	],
};
