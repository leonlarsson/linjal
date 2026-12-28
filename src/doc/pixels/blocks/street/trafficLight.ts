import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const TRAFFIC_LIGHT: IBlockRecipe = {
	id: "traffic-light",
	name: "Traffic light",
	tags: "signal stop go road crossing",
	outline: 0.6,
	lamp: { at: [0, 29], reach: 14 },
	parts: [
		{ part: "tube", of: "metal", shade: 3, size: [2, 22] },
		{ part: "tube", of: "metal", shade: 2.4, size: [6, 2] },
		{ part: "box", of: "metal", shade: 1.8, at: [0, 19], size: [9, 21], round: 2 },
		{ part: "ball", of: "bloom", shade: 4, glows: true, at: [0, 35], size: [5, 5] },
		{ part: "ball", of: "light", shade: 1, at: [0, 29], size: [5, 5] },
		{ part: "ball", of: "leaf", shade: 1, at: [0, 23], size: [5, 5] },
		{
			part: "bar",
			of: "metal",
			shade: 3.4,
			from: [-3, 38],
			to: [3, 38],
			repeat: { times: 3, by: [0, -6] },
		},
	],
};
