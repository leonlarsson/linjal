import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { K } from "./creatureParts";

export const DEER: IBlockRecipe = {
	id: "deer",
	name: "Deer",
	tags: "stag animal forest antlers reindeer",
	outline: 0.5,
	parts: [
		{ part: "bar", of: "wood", shade: 2.4, from: [-5, 12], to: [-7, 1], thick: 2 },
		{ part: "bar", of: "wood", shade: 2.4, from: [9, 12], to: [10, 1], thick: 2 },
		{ part: "ball", of: "wood", shade: 4.2, at: [0, 14], size: [24, 10] },
		{
			part: "shape",
			of: "wood",
			shade: 4.2,
			points: [
				[5, 13],
				[8, 26],
				[13, 26],
				[12, 12],
			],
		},
		{ part: "bar", of: "wood", shade: 3.6, from: [-9, 13], to: [-10, 1], thick: 3, thin: 2 },
		{ part: "bar", of: "wood", shade: 3.6, from: [6, 12], to: [6, 1], thick: 3, thin: 2 },
		{ part: "ball", of: "sand", shade: 6, at: [-12, 16], size: [4, 5] },
		{ part: "ball", of: "sand", shade: 5.6, at: [11, 15], size: [3, 7] },
		{
			part: "pixels",
			of: "sand",
			shade: 6,
			at: [-3, 14],
			rows: ["4..4...4", "..4..4..", "4...4..4"],
		},
		{
			part: "pixels",
			of: "wood",
			shade: 4.4,
			at: [11.5, 22],
			rows: [
				"s..s....s..s.",
				"s..s.s.s..s..",
				".s.s.s.s.ss..",
				"..sss..sss...",
				"...ss.ss.....",
				".33.s.s......",
				"..3444444....",
				"...444k444...",
				"...444444444.",
				"...4444455kk.",
				"....444555...",
			],
			key: { ...K, s: ["sand", 4] },
		},
	],
};
