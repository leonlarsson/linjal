import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const RAILWAY_TRACK: IBlockRecipe = {
	id: "railway-track",
	name: "Railway track",
	tags: "rails train sleepers ground tram",
	parts: [
		{ part: "box", texture: "gravel", at: [0, 0], size: [64, 3] },
		{
			part: "box",
			of: "wood",
			shade: 3,
			at: [-28, 1],
			size: [5, 4],
			repeat: { times: 8, by: [8, 0] },
		},
		{ part: "box", of: "metal", shade: 3.4, at: [0, 4], size: [64, 1] },
		{ part: "box", of: "metal", shade: 6, at: [0, 5], size: [64, 1] },
	],
};
