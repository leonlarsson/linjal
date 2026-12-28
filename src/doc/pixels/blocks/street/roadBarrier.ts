import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROAD_BARRIER: IBlockRecipe = {
	id: "road-barrier",
	name: "Road barrier",
	tags: "road work block stripes closed",
	outline: 0.7,
	lamp: { at: [-13, 20], reach: 12 },
	parts: [
		{
			part: "bar",
			of: "metal",
			shade: 4,
			from: [-11, 17],
			to: [-15, 0],
			thick: 2,
			isMirrored: true,
		},
		{
			part: "bar",
			of: "metal",
			shade: 3,
			from: [-12, 17],
			to: [-8, 0],
			thick: 2,
			isMirrored: true,
		},
		{ part: "box", of: "stone", shade: 6.6, at: [0, 11], size: [34, 6] },
		{ part: "box", of: "stone", shade: 6.6, at: [0, 4], size: [30, 3] },
		{
			part: "shape",
			of: "brick",
			shade: 4,
			points: [
				[-16, 11],
				[-12, 11],
				[-9, 17],
				[-13, 17],
			],
			repeat: { times: 4, by: [8, 0] },
		},
		{
			part: "shape",
			of: "brick",
			shade: 4,
			points: [
				[-14, 4],
				[-10, 4],
				[-9, 7],
				[-13, 7],
			],
			repeat: { times: 4, by: [7, 0] },
		},
		{
			part: "ball",
			of: "light",
			shade: 6,
			glows: true,
			at: [-13, 19],
			size: [4, 4],
			isMirrored: true,
		},
	],
};
