import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const SAND_DUNE: IBlockRecipe = {
	id: "sand-dune",
	name: "Sand dune",
	tags: "desert hill beach",
	parts: [
		{
			part: "shape",
			of: "sand",
			shade: 3,
			points: [
				[-10, 0],
				[2, 16],
				[14, 23],
				[21, 14],
				[32, 5],
				[40, 0],
			],
			faces: [-0.1, 0],
		},
		{
			part: "shape",
			of: "sand",
			shade: 4.8,
			texture: {
				layout: { kind: "layers", thickness: [3, 4], wave: 3 },
				joint: 0.8,
				relief: 0.2,
				vary: 0.2,
			},
			points: [
				[-40, 0],
				[-24, 6],
				[-8, 15],
				[5, 21],
				[14, 23],
				[11, 17],
				[14, 10],
				[10, 4],
				[13, 0],
			],
		},
		{
			part: "shape",
			of: "sand",
			shade: 5.6,
			points: [
				[-24, 6],
				[-8, 15],
				[5, 21],
				[14, 23],
				[4, 18],
				[-8, 13],
			],
		},
	],
};
