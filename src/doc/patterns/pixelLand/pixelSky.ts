import { clamp, mod, TAU } from "#/lib/math";

import { seedOfThing } from "./pixelLayers";
import { type IScene, lightAt, SKY_GLOW, settled, skyToneAt, steppedSky } from "./pixelScene";
import { LAND, SKY } from "./pixelScreen";
import { chanceOf, drawBird, drawFlat, drawPuffy, type TInk } from "./pixelSprites";
import { type TPixelThing } from "./pixelThings";
import { comesAndGoes, spellOf } from "./pixelTime";

export const paintSky = (scene: IScene) => {
	const { screen, columns, rows, horizon, hour, options, seed, unit } = scene;
	const { starAmount } = options.pixelLand;
	const last = Math.min(horizon + 1, rows);
	const steps = Math.max(screen.steps[SKY], 1);
	const far = unit * (0.35 + SKY_GLOW * 0.5);
	// The glow of one that has gone down goes after it.
	const glows = scene.lights
		.map((one) => ({ ...one, share: clamp(1 - (one.y - horizon) / (far * 0.45), 0, 1) }))
		.filter((one) => one.share > 0);

	for (let y = 0; y < last; y++) {
		const tone = skyToneAt(scene, y);
		const level = steppedSky(scene, tone);

		for (let x = 0; x < columns; x++) {
			let lift = 0;

			for (const one of glows) {
				const away = Math.hypot(x - one.x, (y - one.y) * 1.15);

				if (away < far) {
					const near = (1 - away / far) ** 1.6 * one.share;
					lift = Math.max(lift, (near * SKY_GLOW * 0.9) / Math.sqrt(steps));
				}
			}

			const isLifted = lift > 0 && tone < hour.low;
			screen.set(x, y, SKY, isLifted ? steppedSky(scene, Math.min(tone + lift, hour.low)) : level);
		}
	}

	const stars = hour.stars * starAmount;

	if (stars <= 0) {
		return;
	}

	// A star at most to each square of a grid, so none crowd each other.
	const apart = Math.max(Math.round(unit / 22), 3);

	for (let j = 0; j * apart < horizon; j++) {
		for (let i = 0; i * apart < columns; i++) {
			const x = Math.floor((i + 0.12 + chanceOf(seed, i, j + 500) * 0.76) * apart);
			const y = Math.floor((j + 0.12 + chanceOf(seed, i, j + 900) * 0.76) * apart);
			const high = Math.max(1 - y / Math.max(horizon, 1), 0);
			const luck = chanceOf(seed, i, j + 1300);

			if (x >= columns || y >= horizon || luck > stars * 0.75 * high ** 0.7) {
				continue;
			}

			const under = screen.level[y * columns + x];
			const isBright = luck < stars * 0.16 * high;
			const level = Math.round(
				Math.min(under + (isBright ? steps : Math.max(steps / 2, 1)), steps),
			);
			// Each goes faint for a moment, some more often than others, and out at the middle of it.
			const spell = spellOf(
				scene.flow,
				1 + Math.floor(chanceOf(seed, i, j + 1700) * 3),
				chanceOf(seed, i, j + 2100),
				0.12,
			);

			if (level - under < 0.8 || (spell !== null && spell > 0.25 && spell < 0.75)) {
				continue;
			}

			screen.set(x, y, SKY, level);

			if (luck < stars * 0.035 * high && unit > 70 && spell === null) {
				const arm = Math.min(Math.round(under) + 1, steps);
				screen.set(x + 1, y, SKY, arm);
				screen.set(x - 1, y, SKY, arm);
				screen.set(x, y + 1, SKY, arm);
				screen.set(x, y - 1, SKY, arm);
			}
		}
	}
};

/** A shooting star, once in every turn, where the stars are out. */
export const paintShooting = (scene: IScene) => {
	const { screen, columns, horizon, hour, options, seed, unit, flow } = scene;
	const out = (flow - 0.62) / 0.045;

	if (out <= 0 || out >= 1 || hour.stars * options.pixelLand.starAmount < 0.25) {
		return;
	}

	const steps = screen.steps[SKY];
	const side = chanceOf(seed, 47) < 0.5 ? -1 : 1;
	const long = unit * 0.45;
	const from = columns * (0.5 - side * (0.05 + chanceOf(seed, 48) * 0.3));
	const top = horizon * (0.08 + chanceOf(seed, 49) * 0.15);
	const tail = long * 0.4 * Math.min(1, (1 - out) * 2.5);

	for (let i = 0; i < tail; i++) {
		const along = long * out - i;

		if (along >= 0) {
			const [x, y] = [Math.round(from + side * along), Math.round(top + along * 0.5)];
			screen.set(x, y, SKY, Math.max(steps - (i > tail * 0.35 ? 1 : 0), 0));
		}
	}
};

/** A moon's craters: where each is and how wide, as shares of its radius. */
const CRATERS = [
	[-0.3, -0.35, 0.26],
	[0.35, 0.1, 0.2],
	[-0.15, 0.45, 0.17],
	[0.3, -0.5, 0.11],
	[-0.6, 0.12, 0.12],
];

export const paintSun = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, hour, seed } = scene;
	const steps = screen.steps[SKY];
	const r = Math.max((thing.size * unit) / 2, 1.2);
	const [cx, cy] = [Math.round(thing.x * columns), Math.round(thing.y * rows)];
	const isMoon = thing.sort === "moon";
	const auto = isMoon && chanceOf(seed, 77) < 0.55 ? "crescent" : "full";
	const look = thing.look === "auto" ? auto : thing.look;
	const side = thing.isFlipped ? -1 : 1;
	const dim = Math.max(steps - 1, Math.min(settled(scene, hour.low * steps), steps));

	for (let dy = -Math.floor(r); dy <= r; dy++) {
		const half = Math.floor(Math.sqrt(r * r - dy * dy));
		const bar = Math.max(Math.round(r * 0.2), 2);

		if (look === "striped" && dy > 0 && (dy % bar) / bar < 0.2 + (dy / r) * 0.4) {
			continue;
		}

		for (let dx = -half; dx <= half; dx++) {
			if (look === "crescent" && Math.hypot(dx + side * r * 0.5, dy + r * 0.18) < r * 0.88) {
				continue;
			}

			const isCrater =
				isMoon &&
				look === "full" &&
				r > 4 &&
				CRATERS.some(([u, v, w]) => Math.hypot(dx / r - u * side, dy / r - v) < w);
			screen.set(cx + dx, cy + dy, SKY, isCrater ? dim : steps);
		}
	}
};

/** How far the wind takes a cloud in a turn, as a share of the picture. */
const CLOUD_WAY = 0.2;

export const paintCloud = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, hour, seed, flow } = scene;
	const steps = screen.steps[SKY];
	const own = seedOfThing(scene, thing);
	const look = thing.look === "auto" ? (chanceOf(seed, 79) < 0.5 ? "flat" : "puffy") : thing.look;
	const way = chanceOf(seed, 78) < 0.5 ? -1 : 1;
	const wide = thing.size * unit;

	for (const isNext of flow > 0 ? [true, false] : [false]) {
		const along = mod(flow + (isNext ? 0 : 0.5), 1);
		const worn = (1 - comesAndGoes(along, 0.3)) * wide * 0.56;
		const cx = Math.round((thing.x + (along - 0.5) * CLOUD_WAY * way) * columns);
		const cy = Math.round(thing.y * rows + (isNext ? (chanceOf(own, 41) - 0.5) * unit * 0.06 : 0));
		const sky = skyToneAt(scene, cy) * steps;
		const lit = clamp(
			Math.max(settled(scene, hour.cloud * steps), settled(scene, sky + 1.1)),
			0,
			steps,
		);
		const belly = clamp(
			Math.max(settled(scene, hour.belly * steps), settled(scene, sky - 0.5)),
			0,
			Math.max(lit - 1, 0),
		);
		const base = lit - clamp(lit - belly - 1, 0, 1);
		const rowsOf = new Map<number, Map<number, TInk>>();
		(look === "flat" ? drawFlat : drawPuffy)(
			(x, y, ink) => {
				const row = rowsOf.get(y) ?? new Map<number, TInk>();
				rowsOf.set(y, row.set(x, ink));
			},
			{
				wide: wide * (isNext ? 0.75 + chanceOf(own, 42) * 0.35 : 1),
				seed: own + (isNext ? 5113 : 0),
				light: lightAt(scene, cx) * (thing.isFlipped ? -1 : 1),
			},
		);
		const ends = new Map(
			[...rowsOf].map(([y, row]) => {
				const across = [...row.keys()];

				return [y, [Math.min(...across) + worn, Math.max(...across) - worn]] as const;
			}),
		);
		const has = (x: number, y: number) => {
			const [from, to] = ends.get(y) ?? [1, 0];

			return x >= from && x <= to && !!rowsOf.get(y)?.has(x);
		};

		for (const [y, row] of rowsOf) {
			for (const [x, ink] of row) {
				if (!has(x, y)) {
					continue;
				}

				const isTop = ink === "base" && worn > 0 && !has(x, y + 1) && rowsOf.get(y + 1)?.has(x);
				const tone = ink === "lit" || isTop ? lit : ink === "base" ? base : belly;
				screen.set(cx + (thing.isFlipped ? -x : x), cy - y, SKY, tone);
			}
		}
	}
};

export const paintBirds = (scene: IScene, thing: TPixelThing) => {
	const { screen, columns, rows, unit, flow } = scene;
	const own = seedOfThing(scene, thing);
	const each = clamp((thing.size * unit) / 7, 3, Math.max(unit * 0.06, 3));
	const side = thing.isFlipped ? -1 : 1;
	const flock = Math.ceil(thing.count / 2 + 1) * each * 1.6;
	const lap = columns + flock * 2;
	const lead = mod(thing.x * columns + flock + side * flow * lap, lap) - flock;
	const lift = Math.sin(TAU * flow * 2) * unit * 0.025;

	for (let i = 0; i < thing.count; i++) {
		const arm = i % 2 === 0 ? 1 : -1;
		const back = Math.ceil(i / 2);
		const x = Math.round(lead - side * back * each * (1.1 + chanceOf(own, i, 61) * 0.5));
		const y = Math.round(
			thing.y * rows + lift + arm * back * each * (0.55 + chanceOf(own, i, 62) * 0.35),
		);
		drawBird((dx, dy) => screen.set(x + dx, y - dy, LAND, 0), {
			wide: each,
			beat: Math.floor(chanceOf(own, i, 63) * 4) + Math.floor(flow * 96),
		});
	}
};
