import { BROAD, bareRock, grove, landOf, ridge, roadThrough, sceneOf } from "./sceneParts";

export const castle = () =>
	sceneOf({
		size: [800, 450],
		daylight: 0.9,
		sun: [1080, 100],
		sunStrength: 0.7,
		paletteId: "golden-hour",
		layers: [
			{
				name: "Sky",
				paint: [["gradient", [400, 0], [400, 300], { of: "sky" }]],
			},
			{
				name: "Clouds",
				blocks: [
					["cloud-bank", 128, 142, { sets: { width: 240, height: 84 } }],
					["cloud-bank", 706, 122, { seed: 5, sets: { width: 250, height: 84 } }],
					["cloud-bank", 292, 66, { seed: 9, sets: { width: 130, height: 28 } }],
				],
			},
			{
				name: "Mountains",
				blocks: [
					[
						"alps",
						400,
						308,
						{ seed: 3, sets: { width: 880, height: 170, peaks: 7, haze: 0.9, snowline: 0.4 } },
					],
					[
						"alps",
						74,
						336,
						{ seed: 8, sets: { width: 500, height: 224, peaks: 2, haze: 0.3, snowline: 0.45 } },
					],
					[
						"alps",
						734,
						336,
						{ seed: 12, sets: { width: 480, height: 232, peaks: 2, haze: 0.3, snowline: 0.45 } },
					],
				],
			},
			{
				name: "Far hills",
				blocks: [
					[
						"wooded-hill",
						400,
						372,
						{
							sets: {
								width: 860,
								height: 98,
								trees: 8,
								needles: "sky",
								haze: 0.9,
								broad: 0,
								hump: 0.2,
							},
						},
					],
					["mist", 330, 350, { seed: 2, sets: { width: 700, height: 26, shade: 6, thick: 0.6 } }],
					[
						"wooded-hill",
						400,
						396,
						{ seed: 4, sets: { width: 860, height: 92, trees: 12, haze: 0.5, hump: 0.3 } },
					],
				],
			},
			{
				name: "Trees behind the castle",
				blocks: [
					ridge(21, 15, 0.25, [
						[0, 368],
						[50, 326],
						[90, 286],
						[130, 268],
						[200, 262],
						[300, 266],
						[560, 284],
						[620, 290],
						[680, 310],
						[740, 344],
						[800, 374],
					]),
				],
			},
			{
				name: "Ground behind the castle",
				blocks: [
					landOf(
						"alpine-meadow",
						[
							[72, 360],
							[86, 312],
							[116, 290],
							[160, 279],
							[210, 276],
							[300, 278],
							[300, 360],
						],
						15,
						{ hasPath: false, flowers: 0.1 },
					),
				],
			},
			{
				name: "Castle",
				blocks: [["fairy-castle", 404, 298, { size: 1.2, sets: { ground: "nothing" } }]],
			},
			{
				name: "Court before the gate",
				blocks: [
					landOf(
						"alpine-meadow",
						[
							[70, 372],
							[84, 334],
							[130, 314],
							[200, 300],
							[232, 291],
							[262, 289],
							[290, 292],
							[340, 298],
							[430, 305],
							[530, 312],
							[600, 318],
							[600, 372],
						],
						5,
						{ hasPath: false, flowers: 0.2 },
					),
				],
			},
			{
				name: "Shadow of the castle",
				blocks: [
					landOf(
						"alpine-meadow",
						[
							[150, 291],
							[172, 285],
							[205, 282],
							[236, 281],
							[236, 289],
							[258, 290],
							[300, 293],
							[352, 299],
							[430, 306],
							[430, 311],
							[350, 305],
							[296, 300],
							[262, 297],
							[226, 299],
							[186, 297],
						],
						25,
						{ hasPath: false, flowers: 0, grass: "leaf-2" },
					),
				],
			},
			{
				name: "Road from the gate",
				blocks: [
					roadThrough(
						[
							[262, 290],
							[258, 298],
							[232, 306],
							[186, 310],
							[140, 318],
							[110, 332],
							[102, 350],
						],
						[9, 15],
						3,
					),
				],
			},
			{
				name: "Trees round the court",
				blocks: [
					grove([84, 118, 304], 17, 41),
					grove([122, 156, 290], 15, 42, BROAD),
					grove([168, 206, 288], 20, 43),
					grove([208, 234, 283], 15, 44, BROAD),
				],
			},
			{
				name: "Foot of the walls",
				blocks: [
					["bush", 233, 296, { seed: 3, size: 0.62 }],
					["bush", 243, 299, { seed: 8, size: 0.42 }],
					["bush", 284, 299, { seed: 5, size: 0.5 }],
					["bush", 296, 300, { seed: 6, size: 0.7 }],
					["rose-bush", 312, 302, { seed: 6, size: 0.55 }],
					["bush", 332, 304, { seed: 11, size: 0.6 }],
					["bush", 350, 306, { seed: 12, size: 0.8 }],
					["bush", 374, 309, { seed: 13, size: 0.55 }],
					["bush", 396, 311, { seed: 14, size: 0.75 }],
				],
			},
			{
				name: "Trees before the castle",
				blocks: [
					ridge(6, 17, 0.12, [
						[0, 392],
						[50, 384],
						[96, 380],
						[124, 358],
						[150, 340],
						[200, 334],
						[300, 330],
						[350, 322],
						[430, 322],
						[530, 322],
						[552, 314],
						[576, 306],
						[600, 308],
						[650, 320],
						[710, 346],
						[760, 372],
						[800, 386],
					]),
					bareRock(4, [
						[402, 336],
						[418, 325],
						[448, 328],
						[458, 346],
						[448, 372],
						[416, 378],
						[400, 358],
					]),
					bareRock(9, [
						[514, 344],
						[532, 329],
						[568, 332],
						[582, 352],
						[572, 376],
						[536, 384],
						[518, 366],
					]),
				],
			},
			{
				name: "Road through the trees",
				blocks: [
					roadThrough(
						[
							[98, 346],
							[108, 360],
							[160, 367],
							[230, 363],
							[296, 366],
							[340, 380],
							[348, 402],
						],
						[15, 20],
						4,
					),
				],
			},
			{
				name: "Trees in front",
				blocks: [
					ridge(31, 19, 0, [
						[0, 400],
						[60, 392],
						[130, 389],
						[220, 387],
						[296, 390],
						[322, 424],
						[376, 424],
						[388, 398],
						[420, 392],
						[480, 384],
						[590, 386],
						[680, 394],
						[800, 400],
					]),
				],
			},
			{
				name: "Meadow",
				blocks: [
					[
						"alpine-meadow",
						400,
						450,
						{
							sets: { width: 860, height: 58, top: 0.5, hump: 0.12, hasPath: false },
						},
					],
				],
			},
			{
				name: "Road over the meadow",
				blocks: [
					roadThrough(
						[
							[348, 400],
							[346, 408],
							[316, 416],
							[262, 424],
							[244, 434],
							[290, 446],
							[350, 456],
						],
						[19, 46],
						5,
					),
				],
			},
			{
				name: "Autumn trees",
				blocks: [
					grove([196, 214, 346], 17, 61, { ...BROAD, leaves: "light-1" }),
					grove([392, 404, 390], 20, 62, { ...BROAD, leaves: "brick+1" }),
					grove([474, 498, 372], 18, 63, { ...BROAD, leaves: "light-2" }),
					grove([612, 640, 352], 17, 64, { ...BROAD, leaves: "brick+1" }),
					grove([688, 704, 376], 19, 65, { ...BROAD, leaves: "light-1" }),
					grove([150, 170, 392], 16, 66, { ...BROAD, leaves: "brick+1" }),
				],
			},
			{
				name: "Trees on the meadow",
				blocks: [
					grove([112, 170, 414], 12, 51, BROAD),
					grove([392, 470, 418], 14, 52, BROAD),
					grove([476, 512, 420], 30, 53),
					grove([560, 616, 424], 34, 54, { ...BROAD, leaves: "light-1" }),
					grove([612, 690, 434], 48, 55, BROAD),
					grove([596, 640, 440], 12, 56, { ...BROAD, leaves: "bloom" }),
					grove([120, 190, 448], 14, 57, BROAD),
				],
			},
			{
				name: "Rocks and flowers",
				blocks: [
					bareRock(21, [
						[404, 436],
						[412, 424],
						[430, 420],
						[446, 427],
						[452, 438],
					]),
					bareRock(22, [
						[196, 424],
						[204, 416],
						[216, 417],
						[222, 425],
					]),
					bareRock(23, [
						[532, 446],
						[540, 437],
						[552, 435],
						[566, 440],
						[570, 448],
					]),
					["wildflowers", 470, 444, { seed: 3, size: 0.8 }],
					["poppies", 500, 440, { seed: 4, size: 0.7 }],
					["lavender", 214, 448, { seed: 5, size: 0.8 }],
					["wildflowers", 164, 430, { seed: 6, size: 0.7 }],
				],
			},
			{
				name: "Fences by the road",
				blocks: [
					["street-fence/rails", 400, 434, { seed: 5, sets: { long: 60, height: 9 } }],
					[
						"street-fence/rails",
						664,
						444,
						{ seed: 6, sets: { long: 70, height: 11, runs: "down-right" } },
					],
				],
			},
			{
				name: "Lamps by the road",
				blocks: [
					["gas-lamp", 366, 412, { size: 0.55 }],
					["gas-lamp", 232, 440, { size: 0.8 }],
					["gas-lamp", 146, 322, { size: 0.4 }],
					["gas-lamp", 208, 302, { size: 0.35 }],
				],
			},
			{
				name: "Travelers",
				blocks: [
					["covered-wagon", 292, 444, { size: 0.8 }],
					[
						"passer-by",
						336,
						418,
						{ seed: 5, sets: { turn: 180, height: 17, walks: true, coat: "brick" } },
					],
					[
						"passer-by/child",
						326,
						420,
						{ seed: 6, sets: { turn: 180, height: 11, coat: "light-1" } },
					],
					["passer-by/shopper", 244, 368, { seed: 9, sets: { height: 13, coat: "cloth" } }],
					["passer-by", 130, 364, { seed: 12, sets: { turn: 90, height: 13, coat: "bloom" } }],
					["passer-by", 190, 312, { seed: 14, sets: { turn: 180, height: 10, coat: "cloth-1" } }],
					["passer-by/guard", 252, 300, { seed: 2, sets: { height: 10, holds: "nothing" } }],
					["passer-by/guard", 274, 301, { seed: 3, sets: { height: 10, holds: "nothing" } }],
				],
			},
			{
				name: "Animals",
				blocks: [
					["deer", 482, 430, { size: 0.7 }],
					["sheep", 150, 438, { size: 0.5 }],
					["sheep", 168, 442, { size: 0.5, isFlipped: true }],
				],
			},
			{
				name: "Birds",
				blocks: [
					["far-birds", 330, 170, { size: 0.8 }],
					["far-birds", 600, 150, { seed: 4, size: 0.6 }],
				],
			},
			{
				name: "Firs at the sides",
				blocks: [
					["stand-of-firs", 26, 458, { seed: 17, sets: { width: 110, tall: 170, count: 6 } }],
					["stand-of-firs", 786, 462, { seed: 18, sets: { width: 110, tall: 190, count: 6 } }],
				],
			},
		],
	});
