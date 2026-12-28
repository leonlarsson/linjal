import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

import { windows } from "./vehicleParts";

export const TUGBOAT: IBlockRecipe = {
	id: "tugboat",
	name: "Tugboat",
	tags: "harbor tug fishing boat small ship water",
	outline: 0.6,
	bobs: 1,
	picks: { hull: "brick|leaf|cloth", house: "stone|light" },
	parts: [
		{ part: "tube", of: "metal", shade: 2.4, at: [-8, 19], size: [5, 14] },
		{ part: "box", of: "brick", shade: 4, at: [-8, 27], size: [6, 3] },
		{ part: "box", of: "$house", shade: 6, at: [-3, 10], size: [22, 11] },
		{ part: "box", of: "$house", shade: 6, at: [3, 20], size: [13, 9] },
		{ part: "box", of: "wood", shade: 3.4, at: [3, 28], size: [16, 2] },
		...windows(0, 22, [4, 5], 2, 6),
		{
			part: "ball",
			of: "sky",
			shade: 4,
			at: [-9, 15],
			size: [4, 4],
			repeat: { times: 3, by: [6, 0] },
		},
		{
			part: "shape",
			of: "$hull",
			shade: 3.6,
			points: [
				[-22, 13],
				[-10, 11],
				[12, 11],
				[27, 17],
				[20, 0],
				[-17, 0],
			],
		},
		{ part: "bar", of: "sand", shade: 6, from: [-21, 11], to: [12, 9], thick: 1 },
		{ part: "bar", of: "sand", shade: 6, from: [12, 9], to: [25, 14], thick: 1 },
		{
			part: "ball",
			of: "metal",
			shade: 1.4,
			at: [-12, 5],
			size: [6, 6],
			repeat: { times: 3, by: [11, 0] },
		},
		{
			part: "ball",
			of: "$hull",
			shade: 3,
			at: [-12, 5],
			size: [2, 2],
			repeat: { times: 3, by: [11, 0] },
		},
	],
};
