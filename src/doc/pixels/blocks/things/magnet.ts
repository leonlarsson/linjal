import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const MAGNET: IBlockRecipe = {
	id: "magnet",
	name: "Magnet",
	tags: "horseshoe attract pull",
	outline: 1.2,
	parts: [
		{
			part: "ring",
			of: "brick",
			shade: 4,
			at: [0, 7],
			size: [16, 14],
			thick: 5,
			from: 180,
			to: 360,
		},
		{ part: "box", of: "brick", shade: 3.6, at: [-5.5, 7], size: [5, 4] },
		{ part: "box", of: "brick", shade: 4.6, at: [5.5, 7], size: [5, 4] },
		{ part: "box", of: "metal", shade: 5.6, at: [-5.5, 11], size: [5, 4] },
		{ part: "box", of: "metal", shade: 6.4, at: [5.5, 11], size: [5, 4] },
	],
};
