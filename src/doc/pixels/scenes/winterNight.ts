import { sceneOf, type TStep, winding } from "./sceneParts";

export const winterNight = () =>
	sceneOf({
		size: [720, 405],
		daylight: 0.3,
		sun: [1100, -900],
		sunStrength: 0.8,
		paletteId: "winter-night",
		layers: [
			{
				name: "Ground",
				paint: [
					["rectangle", [0, 0], [719, 404], { of: "metal", shade: 5 }],
					...(
						[
							[70, 60, 120],
							[250, 24, 90],
							[560, 150, 110],
							[470, 340, 120],
							[60, 250, 90],
							[330, 330, 80],
						] as const
					).map(
						([x, y, size]): TStep => [
							"soft",
							[x, y],
							[x + 60, y + 24],
							{ of: "metal", shade: 4, size, hardness: 0 },
						],
					),
					...winding(
						"soft",
						[
							[-20, 352],
							[70, 336],
							[150, 312],
							[250, 334],
							[350, 366],
							[460, 344],
							[560, 290],
							[630, 210],
							[664, 130],
							[740, 60],
						],
						{ of: "earth", shade: 4, size: 44, hardness: 0.5 },
					),
					...winding(
						"spray",
						[
							[0, 340],
							[150, 306],
							[350, 360],
							[560, 284],
							[660, 130],
							[720, 70],
						],
						{ of: "earth", shade: 2, size: 36, hardness: 0.2 },
					),
				],
			},
			{
				name: "Village",
				blocks: [
					["tall-fir", 44, 82, { sets: { snow: true } }],
					["tall-fir", 92, 66, { sets: { snow: true } }],
					["tall-fir", 12, 122, { sets: { snow: true } }],
					["timber-house", 176, 112, { sets: { snow: true, roofing: "straw", roof: "sand" } }],
					["timber-house", 560, 120, { sets: { snow: true, turn: 90, hasDormer: true } }],
					["tall-fir", 488, 84, { sets: { snow: true } }],
					["tall-fir", 708, 176, { sets: { snow: true } }],
					[
						"timber-house",
						72,
						226,
						{ sets: { snow: true, turn: 90, roofing: "tiles", roof: "brick" } },
					],
					["great-church", 350, 266, { sets: { snow: true } }],
					["old-tree/bare", 676, 262, { sets: { snow: true } }],
					["smithy", 664, 330, { sets: { snow: true, turn: 90 } }],
					["tall-fir", 18, 312, { sets: { snow: true } }],
					["old-tree/bare", 132, 392, { sets: { snow: true } }],
					["outcrop", 250, 398, { sets: { snow: true, size: 30 } }],
					["tall-fir", 54, 402, { sets: { snow: true } }],
					["timber-house/inn", 548, 390, { sets: { snow: true } }],
					["tall-fir", 706, 404, { sets: { snow: true } }],
				],
			},
			{
				name: "Fences",
				blocks: [
					["street-fence", 172, 166, { sets: { long: 60, snow: true, hasGate: true } }],
					["street-fence/iron", 502, 200, { sets: { long: 90, snow: true, runs: "down-right" } }],
					["street-fence/iron", 504, 246, { sets: { long: 86, snow: true, hasGate: true } }],
					["street-fence/rails", 134, 262, { seed: 3, sets: { long: 70, snow: true } }],
					["street-fence", 446, 392, { sets: { long: 60, snow: true, runs: "down-right" } }],
				],
			},
			{
				name: "Lamp posts",
				blocks: [
					["lantern-post", 206, 296, { sets: { snow: true } }],
					["lantern-post/twin", 446, 316, { sets: { snow: true } }],
					["lantern-post/wooden", 594, 208, { sets: { snow: true, turn: 90 } }],
					["lantern-post", 86, 312, { sets: { snow: true } }],
				],
			},
			{
				name: "People",
				blocks: [
					["passer-by/lantern-bearer", 640, 160, { seed: 9, sets: {} }],
					["passer-by", 602, 240, { seed: 12, sets: { turn: 180, walks: true } }],
					["passer-by/guard", 229, 305, { seed: 2, sets: {} }],
					["passer-by/lantern-bearer", 214, 330, { seed: 4, sets: { turn: 90 } }],
					["passer-by", 262, 336, { seed: 8, sets: {} }],
					["passer-by/child", 275, 344, { seed: 11, sets: {} }],
					["passer-by", 418, 332, { seed: 3, sets: { turn: 90, walks: false, coat: "brick" } }],
					["passer-by", 431, 327, { seed: 35, sets: { walks: false } }],
					["passer-by/shopper", 372, 366, { seed: 4, sets: { coat: "leaf" } }],
				],
			},
		],
	});
