import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SCAFFOLDING: IBlockRecipe = {
	id: "scaffolding",
	name: "Scaffolding",
	tags: "construction site poles repair",
	parts: [
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [-15, 1],
			to: [15, 21],
			repeat: { times: 2, by: [0, 21] },
		},
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [15, 1],
			to: [-15, 21],
			repeat: { times: 2, by: [0, 21] },
		},
		{ part: "tube", of: "metal", shade: 4.4, at: [-16, 0], size: [2, 52], isMirrored: true },
		{
			part: "box",
			texture: "planks",
			shade: 4.8,
			at: [0, 20],
			size: [40, 3],
			repeat: { times: 2, by: [0, 21] },
		},
		{ part: "box", of: "metal", shade: 4, at: [0, 50], size: [34, 1] },
		{ part: "box", of: "light", shade: 3.6, at: [-16, 30], size: [4, 2], isMirrored: true },
		{ part: "box", of: "metal", shade: 2, at: [-16, 0], size: [6, 1], isMirrored: true },
	],
};
