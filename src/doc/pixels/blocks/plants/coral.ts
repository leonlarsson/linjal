import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const CORAL: IBlockRecipe = {
	id: "coral",
	name: "Branch coral",
	tags: "reef sea ocean underwater pink",
	picks: { hue: "bloom|brick|light" },
	parts: [
		{
			part: "twigs",
			of: "$hue",
			shade: 3,
			at: [-3, 0],
			height: 20,
			thick: 4,
			forks: 4,
			spread: 0.55,
		},
		{
			part: "twigs",
			of: "$hue",
			shade: 5,
			at: [3, 0],
			height: 23,
			thick: 4,
			forks: 4,
			spread: 0.6,
		},
		{ part: "rock", of: "stone", shade: 3.6, size: [15, 4] },
	],
};
