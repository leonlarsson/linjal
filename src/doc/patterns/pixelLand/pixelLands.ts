import { lerp } from "#/lib/math";

import { sideOfLight } from "./pixelDealt";
import {
	airLayer,
	bankTop,
	duneLayer,
	groundLayer,
	rangeLayer,
	skylineLayer,
	waterLayer,
} from "./pixelLayers";
import { type ILayer, type IScene } from "./pixelScene";
import { waveOf } from "./pixelSprites";
import { type TLandStyle } from "./pixelThings";

export const LANDS: Record<TLandStyle, (scene: IScene, many: number) => ILayer[]> = {
	lake: (scene, many) => {
		const { unit, horizon, rows, columns, options, seed } = scene;
		const { growth } = options.pixelLand;
		// The bank is under the mountains, so the light has the open water.
		const side = -sideOfLight(seed);
		const ranges = Array.from({ length: many }, (_, i) => {
			const t = many === 1 ? 0.5 : i / (many - 1);
			const high = unit * lerp(0.24, 0.08, t) * (0.5 + options.height);

			return rangeLayer(scene, {
				high,
				depth: 0.08 + t * 0.34,
				seed: seed * 5 + i,
				look: t > 0.7 && many > 1 ? "round" : "rocky",
				apart: Math.max(high * 1.7, 6),
			});
		});

		return [
			...ranges,
			groundLayer(scene, {
				topAt: (x) => horizon - unit * (0.004 + 0.022 * waveOf(seed + 41, x / (unit * 0.3))),
				depth: 0.5,
				seed: seed + 42,
				wood: { tall: Math.max(unit * 0.055, 3), share: growth * 1.1 },
			}),
			waterLayer(scene),
			groundLayer(scene, {
				topAt: bankTop(scene, side, Math.min(0.2, ((rows - horizon) / unit) * 0.55)),
				depth: 1,
				seed: seed + 45,
				grass: unit * 0.025,
				wood: {
					tall: Math.max(unit, rows * 0.7) * 0.4,
					share: growth * 0.95,
					from: side < 0 ? 0 : columns * 0.72,
					to: side < 0 ? columns * 0.28 : columns,
				},
			}),
		];
	},
	islands: (scene, many) => {
		const { unit, options, seed } = scene;

		return [
			...Array.from({ length: many - 1 }, (_, i) => {
				const t = many <= 2 ? 0 : i / (many - 2);

				return rangeLayer(scene, {
					high: unit * lerp(0.1, 0.06, t) * (0.5 + options.height),
					depth: 0.05 + t * 0.25,
					seed: seed * 5 + i,
					look: "round",
					apart: unit * (0.75 + i * 0.3),
				});
			}),
			waterLayer(scene),
		];
	},
	desert: (scene, many) => {
		const { unit, horizon, rows, options, seed } = scene;

		return Array.from({ length: many }, (_, i) => {
			const t = many === 1 ? 0.5 : i / (many - 1);

			return duneLayer(scene, {
				base: horizon + (rows - horizon) * t * 0.72,
				high: unit * lerp(0.05, 0.2, t) * (0.4 + options.height),
				depth: 0.42 + t * 0.58,
				seed: seed * 5 + i,
				long: unit * lerp(0.5, 1.5, t),
			});
		});
	},
	forest: (scene, many) => {
		const { unit, horizon, rows, options, seed } = scene;
		const { growth } = options.pixelLand;
		const hills = many + 2;

		return [
			rangeLayer(scene, {
				high: unit * 0.26 * (0.5 + options.height),
				depth: 0,
				seed: seed * 5,
				look: "rocky",
				apart: unit * 0.4,
			}),
			...Array.from({ length: hills }, (_, i) => {
				const t = i / (hills - 1);
				const base = lerp(horizon, rows + unit * 0.04, t ** 1.15);
				const high = unit * (0.05 + 0.1 * t) * (0.4 + options.height);

				return groundLayer(scene, {
					topAt: (x) =>
						base -
						high * (waveOf(seed * 9 + i, x / (unit * lerp(0.35, 0.7, t)) + i * 3) * 1.6 - 0.5),
					depth: 0.1 + t * 0.9,
					seed: seed * 9 + i,
					isMisty: t < 1,
					wood: {
						tall: Math.max(unit, rows * 0.7) * lerp(0.07, 0.42, t ** 1.4),
						share: growth === 0 ? 0 : t === 1 ? growth * 0.72 : 0.35 + growth * 0.8,
					},
				});
			}),
		];
	},
	city: (scene, many) => [
		...Array.from({ length: many }, (_, i) => {
			const t = many === 1 ? 1 : i / (many - 1);
			const high = scene.unit * lerp(0.34, 0.16, t) * (0.5 + scene.options.height);

			return skylineLayer(scene, high, 0.05 + t * 0.75, scene.seed * 5 + i);
		}),
		groundLayer(scene, {
			topAt: () => scene.horizon - Math.max(Math.round(scene.unit * 0.012), 1),
			depth: 1,
			seed: scene.seed + 46,
			wood: { tall: Math.max(scene.unit * 0.045, 3), share: scene.options.pixelLand.growth * 0.7 },
		}),
		waterLayer(scene),
	],
	alpine: (scene) => [airLayer(scene), waterLayer(scene)],
	shore: (scene) => [airLayer(scene), waterLayer(scene)],
};
