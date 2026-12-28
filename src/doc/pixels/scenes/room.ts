import { band, sceneOf } from "./sceneParts";

export const room = () =>
	sceneOf({
		daylight: 0.3,
		frameCount: 4,
		sun: [40, 30],
		layers: [
			{
				name: "Walls and floor",
				paint: [
					band(0, 120, { of: "sand", shade: 4 }),
					band(121, 126, { of: "wood", shade: 3 }),
					band(127, 179, { texture: "parquet" }),
				],
			},
			{
				name: "On the wall",
				blocks: [
					["window/sash", 162, 72, { size: 2 }],
					["painting", 84, 62],
					["portrait", 206, 66],
					["wall-clock", 128, 60],
				],
			},
			{
				name: "Furniture",
				blocks: [
					["bookcase", 28, 132],
					["fireplace", 84, 132, { light: { strength: 1.7 } }],
					["grandfather-clock", 122, 132],
					["sofa", 180, 140, { size: 1.5 }],
					["floor-lamp", 242, 142, { size: 1.5, light: { strength: 1.4, reach: 1.4 } }],
					["piano", 288, 136, { size: 1.25 }],
					["houseplant", 144, 134],
					["rug", 176, 170, { size: 2 }],
					["table/coffee", 180, 164],
					["armchair", 118, 162, { size: 1.25 }],
					["cat", 76, 158],
				],
			},
		],
	});
