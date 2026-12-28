import { band, sceneOf } from "./sceneParts";

export const village = () =>
	sceneOf({
		daylight: 0.9,
		layers: [
			{ name: "Sky", paint: [band(0, 179, { of: "sky", shade: 6 })] },
			{
				name: "Far away",
				blocks: [
					["mountain-range", 60, 122],
					["mountain-range", 232, 122],
					["mountain", 146, 122],
					["cloud", 52, 34],
					["tall-cloud", 262, 56],
					["small-cloud", 176, 26],
					["far-birds", 118, 48],
				],
			},
			{
				name: "Ground",
				paint: [band(119, 179, { texture: "meadow" }), band(152, 165, { texture: "cobbles" })],
			},
			{
				name: "Village",
				blocks: [
					["pine/tall", 12, 128],
					["pine", 30, 126],
					["pine", 306, 128],
					["pine/tall", 290, 126],
					["windmill", 262, 136],
					["church", 172, 134],
					["oak", 134, 138],
					["cottage", 54, 144],
					["timbered-house", 104, 148],
					["shop/bakery", 216, 148],
					["village-well", 158, 150],
					["oak/spring", 290, 150],
					["gas-lamp", 80, 152],
					["gas-lamp", 186, 152],
				],
			},
			{
				name: "In front",
				blocks: [
					["townsperson", 142, 160],
					["dog", 124, 162],
					["hand-cart", 226, 162],
					["fence-picket", 16, 170],
					["fence-picket", 47, 170],
					["sunflower", 70, 172],
					["tulips", 90, 174],
					["duck", 150, 174],
					["duck", 168, 177, { isFlipped: true }],
					["rose-bush", 258, 174],
					["wildflowers", 206, 176],
					["bush", 304, 176],
				],
			},
		],
	});
