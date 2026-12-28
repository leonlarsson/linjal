import type { IMapLand } from "#/doc/patterns/map/landRaised";
import { type TMapPiece } from "#/doc/patterns/map/mapSchema";
import { clamp, lerp, smooth, type TVec } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";
import { noiseField } from "../shared/noise";

import { cratersOf, type IMapWants, MOST_COARSE, MOST_FINE, ramp, upliftOf } from "./landRaised";
import { riversOf } from "./landRivers";
import { drain, netOf, readerOf, wear } from "./landWorn";

const makeLand = (wants: IMapWants): IMapLand => {
	const { width, height, seed, rain, swirl, terraces, land, mirror, past } = wants;
	const upliftAt = upliftOf(wants);
	const isWorn = rain > 0 && land !== "craters";

	const coarse = netOf(width, height, MOST_COARSE, 13);
	const count = coarse.columns * coarse.rows;
	const placeOf = (i: number): TVec => [
		coarse.left + (i % coarse.columns) * coarse.step,
		coarse.top + Math.floor(i / coarse.columns) * coarse.step,
	];
	const uplift = Float64Array.from({ length: count }, (_, i) => upliftAt(...placeOf(i)));
	const start = uplift.map((up) => Math.max(up, 0) * 0.5);
	const worn = isWorn ? wear(coarse, start, uplift, 0.25 + rain * 1.5, 14) : start;
	const share = isWorn ? clamp(0.35 + rain * 0.65, 0, 1) : 0;
	const highOf = (values: Float64Array) => values.reduce((most, one) => Math.max(most, one), 1e-6);
	const [highWorn, highStart] = [highOf(worn), highOf(start)];
	const readWorn = readerOf(coarse, worn);

	const unit = Math.min(width, height);
	const stirred = (ownX: number, ownY: number): TVec => {
		const x = mirror === "sides" || mirror === "four" ? Math.abs(ownX) : ownX;
		const y = mirror === "ends" || mirror === "four" ? Math.abs(ownY) : ownY;

		if (swirl === 0) {
			return [x, y];
		}

		const far = Math.sqrt(x * x + y * y) / unit;
		const [cos, sin] = turnOf(swirl * Math.max(0, 1 - far) * Math.max(0, 1 - far) * 0.9);

		return [x * cos - y * sin, x * sin + y * cos];
	};
	const wobbles = [seed + 21, seed + 22].map((own) => noiseField(own, 90, 0.5));
	const grain = noiseField(seed + 23, 60, 0.6);
	const pits = cratersOf(wants);
	const steps = Math.round(terraces * 12);
	const rough = (x: number, y: number) => {
		const [sx, sy] = stirred(x, y);
		const [wx, wy] = [sx + (wobbles[0](sx, sy) - 0.5) * 38, sy + (wobbles[1](sx, sy) - 0.5) * 38];
		const up = upliftAt(wx, wy);
		const above = (Math.max(up, 0) * 0.5) / highStart;
		let value = lerp(above, readWorn(wx, wy) / highWorn, share) * 0.94;
		value += (grain(sx, sy) - 0.5) * 0.05 * (0.3 + wants.roughness) * Math.min(value * 6, 1);

		if (up < 0.12) {
			value += Math.min(up - 0.12, 0) * 0.55 * ramp(-up, -0.12, 0.1) + Math.min(up, 0) * 0.25;
		}

		for (const { x: px, y: py, radius, deep } of pits) {
			const [dx, dy] = [sx - px, sy - py];
			const far2 = (dx * dx + dy * dy) / (radius * radius);

			if (far2 >= 4.5) {
				continue;
			}

			const far = Math.sqrt(far2);

			if (far < 1) {
				const bowl = far2 * far;
				value += deep * (-0.75 + bowl * 1.25);

				if (radius > 110 && far < 0.2) {
					value += deep * 0.5 * (1 - far * 5);
				}
			} else {
				const out = 1 - (far - 1) / 1.13;
				value += deep * 0.5 * out * out * out;
			}
		}

		if (steps > 0) {
			const at = value * (4 + steps);
			const floor = Math.floor(at);
			const by = clamp((at - floor - 0.7) / 0.3, 0, 1);
			value = lerp(value, (floor + smooth(by)) / (4 + steps), Math.min(terraces * 1.6, 1));
		}

		return value;
	};

	// What's drawn: a finer net of its own, only as far as it shows.
	const [wide, tall] = [width * 1.02, height * 1.02 + past * 2];
	const step = Math.max(Math.sqrt((wide * tall) / MOST_FINE), 4);
	const columns = Math.max(Math.ceil(wide / step), 4);
	const rows = Math.max(Math.ceil(tall / step), 4);
	const at = (c: number, r: number): TVec => [(c / columns - 0.5) * wide, (r / rows - 0.5) * tall];
	const values = new Float64Array((columns + 1) * (rows + 1));
	let highest = 1e-6;

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const value = rough(...at(c, r));
			values[r * (columns + 1) + c] = value;
			highest = Math.max(highest, value);
		}
	}

	for (let i = 0; i < values.length; i++) {
		values[i] /= highest;
	}

	const heightAt = (x: number, y: number) => {
		const [gx, gy] = [
			clamp((x / wide + 0.5) * columns, 0, columns - 0.001),
			clamp((y / tall + 0.5) * rows, 0, rows - 0.001),
		];
		const [c, r] = [Math.floor(gx), Math.floor(gy)];
		const i = r * (columns + 1) + c;
		const [tx, ty] = [gx - c, gy - r];
		const over = values[i] + (values[i + 1] - values[i]) * tx;
		const under =
			values[i + columns + 1] + (values[i + columns + 2] - values[i + columns + 1]) * tx;

		return over + (under - over) * ty;
	};

	// Rivers and roads go by the land as it's drawn, so they lie in its valleys.
	const net = netOf(width, height, MOST_COARSE * 2.2, 9);
	const spotOf = (i: number): TVec => [
		net.left + (i % net.columns) * net.step,
		net.top + Math.floor(i / net.columns) * net.step,
	];
	const heights = Float64Array.from({ length: net.columns * net.rows }, (_, i) => {
		const [x, y] = spotOf(i);

		return Math.abs(x) < wide / 2 && Math.abs(y) < tall / 2
			? heightAt(x, y)
			: rough(x, y) / highest;
	});
	const water = drain(heights, net.columns, net.rows, (i) => {
		const [x, y] = [i % net.columns, Math.floor(i / net.columns)];

		return x === 0 || y === 0 || x === net.columns - 1 || y === net.rows - 1 || heights[i] <= 0;
	});
	const flows = water.flows.map((flow) => (flow * net.step * net.step) / 10_000);
	const rivers = riversOf(water, flows, spotOf, seed);

	const tops: IMapLand["tops"] = [];
	const near = Math.max(Math.round(26 / step), 2);

	for (let r = near; r <= rows - near; r += 1) {
		for (let c = near; c <= columns - near; c += 1) {
			const i = r * (columns + 1) + c;
			const value = values[i];
			let isTop = value > 0.04;

			for (let dr = -near; dr <= near && isTop; dr++) {
				for (let dc = -near; dc <= near; dc++) {
					if (values[i + dr * (columns + 1) + dc] > value) {
						isTop = false;
						break;
					}
				}
			}

			if (isTop) {
				tops.push({ at: at(c, r), height: value });
			}
		}
	}

	tops.sort((a, b) => b.height - a.height || a.at[0] - b.at[0]);

	return {
		grid: { columns, rows, values, at },
		heightAt,
		rivers,
		net: {
			columns: net.columns,
			rows: net.rows,
			step: net.step,
			heights,
			flows,
			placeOf: spotOf,
		},
		tops,
	};
};

const known: { key: string; land: IMapLand }[] = [];

const MOST_KEPT = 4;

/** A land, made once for as long as nothing that shapes it changes. */
export const landOf = (wants: IMapWants): IMapLand => {
	const { pieces, ...rest } = wants;
	const key = JSON.stringify([
		rest,
		pieces.filter(({ kind }) => LAND_PIECES.has(kind)).map(({ id: _, ...piece }) => piece),
	]);
	const kept = known.find((one) => one.key === key);

	if (kept) {
		return kept.land;
	}

	const land = makeLand(wants);
	known.unshift({ key, land });
	known.length = Math.min(known.length, MOST_KEPT);

	return land;
};

/** What's put on a map that shapes its land, rather than standing on it. */
export const LAND_PIECES: ReadonlySet<TMapPiece["kind"]> = new Set(["hill", "crater", "volcano"]);
