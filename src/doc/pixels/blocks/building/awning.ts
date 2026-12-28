import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const AWNING: IBlockRecipe = {
	id: "awning",
	name: "Awning",
	tags: "shop cafe shade striped canopy",
	floats: true,
	picks: { cloth: "bloom|cloth|leaf|brick" },
	parts: [
		{
			part: "shape",
			of: "$cloth",
			texture: "striped",
			points: [
				[-14, 12],
				[14, 12],
				[16, 4],
				[-16, 4],
			],
			faces: [0, -0.4],
		},
		{
			part: "box",
			of: "$cloth",
			texture: "striped",
			shade: 3,
			at: [0, 2],
			size: [32, 3],
			isFlat: true,
		},
		{
			part: "box",
			of: "$cloth",
			shade: 3,
			at: [-15, 1],
			size: [2, 1],
			isFlat: true,
			repeat: { times: 4, by: [8, 0] },
		},
		{
			part: "box",
			of: "sand",
			shade: 4,
			at: [-11, 1],
			size: [2, 1],
			isFlat: true,
			repeat: { times: 4, by: [8, 0] },
		},
		{ part: "box", of: "metal", shade: 3, at: [0, 12], size: [30, 2] },
	],
};
