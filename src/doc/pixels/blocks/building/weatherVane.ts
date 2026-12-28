import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WEATHER_VANE: IBlockRecipe = {
	id: "weather-vane",
	name: "Weather vane",
	tags: "rooster cock wind roof arrow",
	floats: true,
	parts: [
		{ part: "bar", of: "metal", shade: 2.6, from: [0.5, 0], to: [0.5, 16], thick: 1 },
		{ part: "ball", of: "light", shade: 4.6, at: [0.5, 5.5], size: [5, 5] },
		{
			part: "pixels",
			of: "metal",
			at: [0, 11],
			rows: [
				"..3...........3..",
				".33...........333",
				"33333333333333333",
				".33...........333",
				"..3...........3..",
			],
		},
		{
			part: "pixels",
			of: "metal",
			at: [1, 14],
			rows: [
				"..........bb...",
				".33......bb3...",
				"333.33...333l..",
				"33.3333.3333...",
				"3..3333333333..",
				".3.333333333...",
				"...333333333...",
				"....3333333....",
				"......333......",
				"......3.3......",
			],
			key: { b: ["bloom", 3], l: ["light", 5], 3: ["metal", 3] },
		},
	],
};
