import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROOF_SLANTED: IBlockRecipe = {
	id: "roof-slanted",
	name: "Slanted roof",
	tags: "lean-to shed house top",
	floats: true,
	parts: [
		{
			part: "shape",
			texture: "boards",
			shade: 3.4,
			points: [
				[-13, 0],
				[-13, 3],
				[13, 13],
				[13, 0],
			],
		},
		{
			part: "shape",
			texture: "shingles",
			of: "brick|wood|stone",
			shade: 4.4,
			points: [
				[-16, 0],
				[-16, 5],
				[16, 18],
				[16, 13],
			],
			faces: [-0.1, -0.4],
		},
	],
};
