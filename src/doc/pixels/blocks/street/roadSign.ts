import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const ROAD_SIGN: IBlockRecipe = {
	id: "road-sign",
	name: "Warning sign",
	tags: "road triangle danger traffic",
	outline: 0.6,
	parts: [
		{ part: "tube", of: "metal", shade: 4, size: [2, 22] },
		{
			part: "shape",
			of: "brick",
			shade: 4,
			points: [
				[-10, 15],
				[10, 15],
				[0, 33],
			],
		},
		{
			part: "shape",
			of: "light",
			shade: 6,
			points: [
				[-6, 17],
				[6, 17],
				[0, 28],
			],
		},
		{
			part: "pixels",
			of: "metal",
			shade: 1,
			at: [0, 18],
			rows: ["44", "44", "44", "..", "44"],
		},
	],
};
