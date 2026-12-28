import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const BALCONY: IBlockRecipe = {
	id: "balcony",
	name: "Balcony",
	tags: "railing iron terrace house",
	floats: true,
	parts: [
		{
			part: "shape",
			of: "stone",
			shade: 4,
			points: [
				[-15, 7],
				[-15, 0],
				[-13, 0],
				[-12, 4],
				[-8, 7],
			],
			isMirrored: true,
		},
		{ part: "box", of: "stone", shade: 5.2, at: [0, 7], size: [36, 3] },
		{
			part: "bar",
			of: "metal",
			shade: 1.6,
			from: [-15.5, 10],
			to: [-15.5, 21],
			repeat: { times: 11, by: [3.1, 0] },
		},
		{
			part: "crown",
			of: "leaf",
			leaf: 1,
			at: [-9, 13],
			size: [12, 6],
			fruit: { of: "bloom", count: 5, shade: 5 },
		},
		{ part: "box", of: "metal", shade: 2.6, at: [0, 21], size: [36, 2] },
		{ part: "tube", of: "metal", shade: 2, at: [-17, 10], size: [2, 12], isMirrored: true },
	],
};
