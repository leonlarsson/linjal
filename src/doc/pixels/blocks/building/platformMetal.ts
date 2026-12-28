import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const PLATFORM_METAL: IBlockRecipe = {
	id: "platform-metal",
	name: "Hanging platform",
	tags: "metal ledge chain lift game factory",
	floats: true,
	outline: 0.4,
	parts: [
		{
			part: "pixels",
			of: "metal",
			at: [-13, 6],
			rows: [
				".4.",
				"4.3",
				".3.",
				".4.",
				"4.3",
				".3.",
				".4.",
				"4.3",
				".3.",
				".4.",
				"4.3",
				".3.",
				".4.",
				"4.3",
				".3.",
			],
			isMirrored: true,
		},
		{ part: "box", texture: "plates", at: [0, 1], size: [32, 5] },
		{
			part: "box",
			of: "light",
			shade: 4.4,
			at: [0, 5],
			size: [34, 2],
			texture: {
				layout: { kind: "rows", heights: [9], widths: [4] },
				gap: 0,
				second: ["metal", -1, -2],
			},
		},
		{ part: "box", of: "metal", shade: 2, size: [30, 1] },
	],
};
