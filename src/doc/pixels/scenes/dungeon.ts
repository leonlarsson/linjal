import { band, sceneOf } from "./sceneParts";

export const dungeon = () =>
	sceneOf({
		daylight: 0.1,
		frameCount: 4,
		layers: [
			{
				name: "Walls and floor",
				paint: [band(0, 139, { texture: "castle" }), band(140, 179, { texture: "flagstones" })],
			},
			{
				name: "On the wall",
				blocks: [
					["wall-torch", 56, 92, { light: { strength: 1.6, reach: 1.5 } }],
					["wall-torch", 160, 92, { light: { strength: 1.6, reach: 1.5 } }],
					["hanging-chains", 108, 36],
					["castle-banner", 108, 92],
					["hanging-cage", 212, 42],
					["dungeon-bars", 26, 138],
					["cobweb", 306, 29],
				],
			},
			{
				name: "Things",
				blocks: [
					["column", 82, 146, { size: 2 }],
					["column", 134, 146, { size: 2 }],
					["magic-portal", 264, 144, { size: 1.5, light: { strength: 1.8, reach: 1.2 } }],
					["gold-pile", 190, 152],
					["chest-open", 160, 158],
					["bone-pile", 40, 160],
					["skeleton", 218, 160, { isFlipped: true }],
					["brazier", 108, 156, { light: { strength: 1.8 } }],
					["knight", 136, 166],
					["slime", 284, 170],
					["barrel", 14, 172],
					["crate", 34, 176],
					["floor-spikes", 226, 178],
				],
			},
		],
	});
