import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const SHEEP: IBlockRecipe = {
	id: "sheep",
	name: "Sheep",
	tags: "farm animal lamb wool flock",
	outline: 0.3,
	parts: [
		{ part: "box", of: "metal", shade: 1.4, at: [-4, 0], size: [2, 6] },
		{ part: "box", of: "metal", shade: 1.4, at: [7, 0], size: [2, 6] },
		{ part: "box", of: "metal", shade: 2, at: [-7, 0], size: [2, 6] },
		{ part: "box", of: "metal", shade: 2, at: [4, 0], size: [2, 6] },
		{ part: "ball", of: "stone", shade: 5.6, at: [0, 10], size: [22, 12] },
		{
			part: "ball",
			of: "stone",
			shade: 6,
			at: [-8, 11],
			size: [7, 7],
			repeat: { times: 4, by: [5, 0] },
		},
		{
			part: "ball",
			of: "stone",
			shade: 6.2,
			at: [-6, 14],
			size: [7, 6],
			repeat: { times: 3, by: [5.5, 0.4] },
		},
		{
			part: "ball",
			of: "stone",
			shade: 5.4,
			at: [-6, 7],
			size: [7, 5],
			repeat: { times: 3, by: [5.5, 0] },
		},
		{
			part: "pixels",
			of: "metal",
			shade: 2.4,
			at: [10, 7],
			rows: [
				"..wwww..",
				".wwwwww.",
				"44wwww44",
				".444444.",
				".4w44w4.",
				".444444.",
				"..4444..",
				"..3333..",
			],
			key: K,
		},
	],
};
