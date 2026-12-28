import { band, sceneOf } from "./sceneParts";

export const camp = () =>
	sceneOf({
		daylight: 0.12,
		frameCount: 4,
		layers: [
			{
				name: "Sky",
				paint: [
					// To far below the picture, so only its darkest shades are in it.
					["gradient", [0, 0], [0, 330], { of: "sky" }],
				],
			},
			{
				name: "Far away",
				blocks: [
					["stars", 60, 58],
					["stars", 140, 50],
					["stars", 216, 62],
					["stars", 292, 48],
					["full-moon", 252, 46],
					["mountain-range", 44, 118],
					["mountain-range", 132, 118],
					["mountain-range", 220, 118],
					["mountain-range", 304, 118],
				],
			},
			{ name: "Ground", paint: [band(115, 179, { texture: "grass" })] },
			{
				name: "Trees",
				blocks: [
					["pine/tall", 14, 126],
					["pine/spruce", 36, 122],
					["pine", 56, 124],
					["pine/tall", 122, 122],
					["pine", 142, 120],
					["pine/spruce", 212, 122],
					["pine/tall", 232, 124],
					["pine", 282, 122],
					["pine/tall", 304, 128],
				],
			},
			{
				name: "Camp",
				blocks: [
					["tent", 92, 140, { sets: { lit: true } }],
					["tent/dome", 254, 142],
					["hollow-log", 124, 158],
					["bear", 292, 158, { isFlipped: true }],
					["child", 134, 154],
					["townsperson", 198, 156, { isFlipped: true }],
					["campfire", 168, 156, { light: { strength: 1.7, reach: 1.8 } }],
					["backpack", 74, 152],
					["lantern", 60, 154],
					["dog", 146, 168],
					["pine/spruce", 8, 178],
					["fern", 36, 178],
					["fern", 268, 178],
					["pine", 312, 179],
				],
			},
		],
	});
