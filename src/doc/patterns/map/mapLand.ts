import { type TMap, type TMapLand, type TMapPiece } from "#/doc/patterns/map/mapSchema";
import { clamp, lerp, seededRandom, type TVec } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";
import type { IContourGrid } from "../shared/marks";
import { noiseField } from "../shared/parts";

/**
 * The land under a map. It's pushed up where noise says, and rain cuts it down: every place sends
 * its water to its lowest neighbor, and is worn by as much as comes past. So valleys branch and
 * lead somewhere, and rivers, roads, shading and contour lines all agree about them. Worked out
 * with nothing but arithmetic and square roots, so it's the same land in every browser.
 */

export interface IMapWants {
	/** How large the map is, in its own units, about its middle. */
	width: number;
	height: number;
	seed: number;
	land: Exclude<TMapLand, "auto">;
	rain: number;
	roughness: number;
	swirl: number;
	terraces: number;
	mirror: TMap["mirror"];
	/** How far past its sides it's drawn, for land that's lifted off the paper. */
	past: number;
	pieces: TMapPiece[];
}

export interface IMapLand {
	/** Heights for contour lines, from below 0 under the sea to 1 on the highest top. */
	grid: IContourGrid;
	/** A place's height, and how much light it has from a direction. */
	heightAt: (x: number, y: number) => number;
	/** Where water runs, from its spring to the sea, with how much there is of it at each spot. */
	rivers: { spots: TVec[]; flows: number[] }[];
	/** A coarser net of places, for finding towns and roads by. */
	net: {
		columns: number;
		rows: number;
		step: number;
		heights: Float64Array;
		flows: Float64Array;
		placeOf: (i: number) => TVec;
	};
	/** Tops, the highest first. */
	tops: { at: TVec; height: number }[];
}

/** How far past the map's sides the land goes on, so what happens at its end is never seen. */
const PAST = 0.14;
/** The most places the land is worn on, then drawn from. */
const MOST_COARSE = 6000;
const MOST_FINE = 46_000;

const smoothly = (t: number) => t * t * (3 - 2 * t);
/** From 0 to 1 as a value goes from one end to the other. */
const ramp = (value: number, from: number, to: number) =>
	smoothly(clamp((value - from) / (to - from), 0, 1));

/** How far the land is pushed up at a place: below 0 it's sea. */
const upliftOf = ({ width, height, seed, land, roughness, pieces }: IMapWants) => {
	const large = noiseField(seed + 11, 420, roughness * 0.6);
	const small = noiseField(seed + 12, 130, roughness);
	const side = noiseField(seed + 13, 700, 0.1);
	const unit = Math.min(width, height);
	const random = seededRandom(seed * 53 + 9);
	const throws = Array.from({ length: 6 }, random);
	const shaped = (x: number, y: number): number => {
		const hills = (large(x, y) - 0.5) * 2;
		const bumps = (small(x, y) - 0.5) * 2;

		switch (land) {
			case "mountains": {
				// Ridges where the noise crosses its middle.
				const ridge = 1 - Math.min(Math.abs(hills) * 2.4, 1);

				return 0.16 + ridge * ridge * 1.25 + bumps * 0.3;
			}
			case "island": {
				const [u, v] = [x / (width * 0.5), y / (height * 0.5)];
				const far = Math.sqrt(u * u + v * v);

				return 0.92 - far * far * 1.35 + hills * 0.75 + bumps * 0.28;
			}
			case "islands":
				return hills * 1.7 + bumps * 0.45 - 0.12;
			case "coast": {
				const [cos, sin] = turnOf(throws[0]);

				return 0.3 + ((x * cos + y * sin) / unit) * 1.7 + hills * 0.75 + bumps * 0.22;
			}
			case "canyon": {
				const across = Math.abs(side(x, y) - 0.5) * 9;

				return 0.95 - 0.86 * (1 - ramp(across, 0.12, 0.62)) + bumps * 0.14 + hills * 0.12;
			}
			case "volcano": {
				const [dx, dy] = [x - (throws[1] - 0.5) * unit * 0.3, y - (throws[2] - 0.5) * unit * 0.2];
				const far = Math.sqrt(dx * dx + dy * dy) / (unit * 0.52);

				return 0.1 + 1.5 / (1 + far * far * 5) + bumps * 0.16 + hills * 0.1;
			}
			case "plains":
				return 0.24 + hills * 0.16 + bumps * 0.12;
			case "craters":
				return 0.5 + hills * 0.12 + bumps * 0.05;
			default:
				return 0.36 + hills * 0.95 + bumps * 0.34;
		}
	};
	// Never all sea, and never all land where it's of shores: raised or lowered until it's some of both.
	const asked = Array.from({ length: 24 * 16 }, (_, i) =>
		shaped((((i % 24) + 0.5) / 24 - 0.5) * width, ((Math.floor(i / 24) + 0.5) / 16 - 0.5) * height),
	).sort((a, b) => a - b);
	const quantile = (share: number) => asked[Math.floor(share * asked.length)];
	const hasShores = land === "islands" || land === "island" || land === "coast";
	const lifted =
		land === "craters"
			? 0
			: Math.max(0.06 - quantile(0.6), 0) + (hasShores ? Math.min(-0.06 - quantile(0.3), 0) : 0);
	const base = (x: number, y: number) => shaped(x, y) + lifted;
	const hills = pieces.filter(({ kind }) => kind === "hill" || kind === "volcano");

	if (hills.length === 0) {
		return base;
	}

	return (x: number, y: number) => {
		let up = base(x, y);

		for (const piece of hills) {
			const [dx, dy] = [x - (piece.x - 0.5) * width, y - (piece.y - 0.5) * height];
			const reach = (piece.size * unit) / 2;
			const far = (dx * dx + dy * dy) / (reach * reach);

			if (far < 4) {
				const share = 1 - far / 4;
				up += piece.height * 1.5 * share * share * share;
			}
		}

		return up;
	};
};

/** The pits of craters, large and small, each with the rim it threw up. */
const cratersOf = ({ width, height, seed, land, pieces }: IMapWants) => {
	const unit = Math.min(width, height);
	const pits = pieces
		.filter(({ kind }) => kind === "crater")
		.map(({ x, y, size, height: deep }) => ({
			x: (x - 0.5) * width,
			y: (y - 0.5) * height,
			radius: (size * unit) / 2,
			deep: Math.max(Math.abs(deep), 0.05) * 0.55,
		}));

	for (const { x, y, size } of pieces.filter(({ kind }) => kind === "volcano")) {
		pits.push({
			x: (x - 0.5) * width,
			y: (y - 0.5) * height,
			radius: size * unit * 0.1,
			deep: 0.3,
		});
	}

	const random = seededRandom(seed * 71 + 3);
	const [wide, tall] = [width * (1 + PAST), height * (1 + PAST)];

	if (land === "craters") {
		const many = clamp(Math.round((wide * tall) / 7600), 30, 420);

		for (let i = 0; i < many; i++) {
			const [x, y, large] = [random(), random(), random()];
			const radius =
				i < 4
					? 190 - i * 38 + large * 40
					: i < 22
						? 44 + large * 58
						: 6 + large * large * large * 34;
			pits.push({
				x: (x - 0.5) * wide,
				y: (y - 0.5) * tall,
				radius,
				deep: Math.min(0.06 + radius * 0.0021, 0.34),
			});
		}
	} else if (land === "volcano") {
		const throws = Array.from({ length: 6 }, seededRandom(seed * 53 + 9));
		pits.push({
			x: (throws[1] - 0.5) * unit * 0.3,
			y: (throws[2] - 0.5) * unit * 0.2,
			radius: unit * 0.075,
			deep: 0.34,
		});
	}

	return pits;
};

/** Water's way down: each place's lowest neighbor, in order from where it ends, by a filled land. */
const drain = (
	heights: Float64Array,
	columns: number,
	rows: number,
	isOutlet: (i: number) => boolean,
) => {
	const count = columns * rows;
	const filled = Float64Array.from(heights);
	const to = new Int32Array(count).fill(-1);
	const far = new Float64Array(count);
	const order = new Int32Array(count);
	const isSeen = new Uint8Array(count);
	const heap = new Int32Array(count);
	let [size, done] = [0, 0];
	const push = (one: number) => {
		let at = size++;

		while (at > 0) {
			const over = (at - 1) >> 1;

			if (filled[heap[over]] <= filled[one]) {
				break;
			}

			heap[at] = heap[over];
			at = over;
		}

		heap[at] = one;
	};
	const pop = () => {
		const top = heap[0];
		const last = heap[--size];
		let at = 0;

		for (;;) {
			let next = 2 * at + 1;

			if (next >= size) {
				break;
			}

			if (next + 1 < size && filled[heap[next + 1]] < filled[heap[next]]) {
				next++;
			}

			if (filled[last] <= filled[heap[next]]) {
				break;
			}

			heap[at] = heap[next];
			at = next;
		}

		heap[at] = last;

		return top;
	};

	for (let i = 0; i < count; i++) {
		if (isOutlet(i)) {
			isSeen[i] = 1;
			to[i] = i;
			push(i);
		}
	}

	while (size > 0) {
		const i = pop();
		order[done++] = i;
		const [x, y] = [i % columns, Math.floor(i / columns)];

		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const [nx, ny] = [x + dx, y + dy];

				if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) {
					continue;
				}

				const j = ny * columns + nx;

				if (isSeen[j] === 1) {
					continue;
				}

				isSeen[j] = 1;
				// Over flat ground it finds a way that isn't straight.
				const lean = 1e-7 * (1 + ((j * 7919) % 97) / 40);
				filled[j] = Math.max(filled[j], filled[i] + lean);
				to[j] = i;
				far[j] = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
				push(j);
			}
		}
	}

	for (let k = 0; k < done; k++) {
		const j = order[k];

		if (to[j] === j) {
			continue;
		}

		const [x, y] = [j % columns, Math.floor(j / columns)];
		let steepest = 0;

		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const [nx, ny] = [x + dx, y + dy];

				if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= columns || ny >= rows) {
					continue;
				}

				const i = ny * columns + nx;
				const long = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
				const fall = (filled[j] - filled[i]) / long;

				if (fall > steepest) {
					steepest = fall;
					to[j] = i;
					far[j] = long;
				}
			}
		}
	}

	const flows = new Float64Array(count).fill(1);

	for (let k = done - 1; k >= 0; k--) {
		const j = order[k];

		if (to[j] !== j) {
			flows[to[j]] += flows[j];
		}
	}

	return { filled, to, far, order, done, flows };
};

/** A net of places over the land and a little past it. */
const netOf = (width: number, height: number, most: number, least: number) => {
	const [wide, tall] = [width * (1 + PAST * 2), height * (1 + PAST * 2)];
	const step = Math.max(Math.sqrt((wide * tall) / most), least);
	const columns = Math.max(Math.ceil(wide / step) + 1, 8);
	const rows = Math.max(Math.ceil(tall / step) + 1, 8);

	return {
		step,
		columns,
		rows,
		left: (-(columns - 1) * step) / 2,
		top: (-(rows - 1) * step) / 2,
	};
};
type TNet = ReturnType<typeof netOf>;

/** A net's values at any place, on a smooth sheet through them. */
const readerOf = ({ columns, rows, left, top, step }: TNet, values: Float64Array) => {
	const weights = (t: number) => {
		const [u, t2] = [1 - t, t * t];

		return [
			(u * u * u) / 6,
			(3 * t2 * t - 6 * t2 + 4) / 6,
			(-3 * t2 * t + 3 * t2 + 3 * t + 1) / 6,
			(t2 * t) / 6,
		];
	};

	return (x: number, y: number) => {
		const [gx, gy] = [
			clamp((x - left) / step, 0, columns - 1.001),
			clamp((y - top) / step, 0, rows - 1.001),
		];
		const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
		const [wx, wy] = [weights(gx - ix), weights(gy - iy)];
		let sum = 0;

		for (let r = 0; r < 4; r++) {
			const row = Math.min(Math.max(iy + r - 1, 0), rows - 1) * columns;

			for (let c = 0; c < 4; c++) {
				sum += values[row + Math.min(Math.max(ix + c - 1, 0), columns - 1)] * wx[c] * wy[r];
			}
		}

		return sum;
	};
};

/** Wears a land down for a number of ages, by the water that comes past and by creep. */
const wear = (
	{ columns, rows, step }: TNet,
	heights: Float64Array,
	uplift: Float64Array,
	rain: number,
	ages: number,
) => {
	const isOutlet = (i: number) => {
		const [x, y] = [i % columns, Math.floor(i / columns)];

		return x === 0 || y === 0 || x === columns - 1 || y === rows - 1 || uplift[i] <= 0;
	};
	let now = heights;
	// A finer net has more places sending water past, and shorter falls.
	const power = (0.35 * rain * Math.sqrt(step / 14) * step) / 14;

	for (let age = 0; age < ages; age++) {
		const { filled, to, far, order, done, flows } = drain(now, columns, rows, isOutlet);
		const next = Float64Array.from(now);

		for (let k = 0; k < done; k++) {
			const j = order[k];

			if (to[j] === j) {
				continue;
			}

			const worn = (power * Math.sqrt(flows[j])) / far[j];
			next[j] = (filled[j] + uplift[j] * 0.06 + worn * next[to[j]]) / (1 + worn);
		}

		const crept = Float64Array.from(next);

		for (let y = 1; y < rows - 1; y++) {
			for (let x = 1; x < columns - 1; x++) {
				const i = y * columns + x;

				if (!isOutlet(i)) {
					crept[i] =
						next[i] +
						0.13 *
							(next[i - 1] + next[i + 1] + next[i - columns] + next[i + columns] - 4 * next[i]);
				}
			}
		}

		now = crept;
	}

	return now;
};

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
	// How much of the land is what the rain left, and how much as it was pushed up.
	const share = isWorn ? clamp(0.35 + rain * 0.65, 0, 1) : 0;
	const highOf = (values: Float64Array) => values.reduce((most, one) => Math.max(most, one), 1e-6);
	const [highWorn, highStart] = [highOf(worn), highOf(start)];
	const readWorn = readerOf(coarse, worn);

	// The land may be stirred round its middle; everything on it goes along.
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
			// The sea's bed goes on down from the shore.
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
			// Shelves: flat, then a steep step up to the next.
			const at = value * (4 + steps);
			const floor = Math.floor(at);
			const by = clamp((at - floor - 0.7) / 0.3, 0, 1);
			value = lerp(value, (floor + smoothly(by)) / (4 + steps), Math.min(terraces * 1.6, 1));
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
	// How much water there is, whatever the net's fineness: in squares of a hundred units.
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

/** The least water worth following, in squares of a hundred units. */
const LEAST_FLOW = 1.2;

/** Rivers as lines from their springs down, each to where it meets a larger one. */
const riversOf = (
	{ to, order, done }: ReturnType<typeof drain>,
	flows: Float64Array,
	placeOf: (i: number) => TVec,
	seed: number,
): IMapLand["rivers"] => {
	const isRiver = (i: number) => to[i] !== i && flows[i] > LEAST_FLOW;
	// Upstream, a river goes on along its largest feeder.
	const feeder = new Map<number, number>();

	for (let k = 0; k < done; k++) {
		const j = order[k];

		if (isRiver(j)) {
			const known = feeder.get(to[j]);

			if (known === undefined || flows[known] < flows[j]) {
				feeder.set(to[j], j);
			}
		}
	}

	const isDone = new Set<number>();
	const rivers: IMapLand["rivers"] = [];
	const [bendX, bendY] = [31, 32].map((by) => noiseField(seed + by, 26, 0.4));

	for (let k = 0; k < done; k++) {
		const mouth = order[k];

		if (!isRiver(mouth) || isDone.has(mouth)) {
			continue;
		}

		const way = [to[mouth]];

		for (let at: number | undefined = mouth; at !== undefined; at = feeder.get(at)) {
			isDone.add(at);
			way.push(at);
		}

		if (way.length < 5) {
			continue;
		}

		let spots = way.map((i): TVec => {
			const [x, y] = placeOf(i);

			return [x + (bendX(x, y) - 0.5) * 17, y + (bendY(x, y) - 0.5) * 17];
		});

		for (let pass = 0; pass < 3; pass++) {
			spots = spots.map(([x, y], i) =>
				i === 0 || i === spots.length - 1
					? [x, y]
					: [
							(spots[i - 1][0] + 2 * x + spots[i + 1][0]) / 4,
							(spots[i - 1][1] + 2 * y + spots[i + 1][1]) / 4,
						],
			);
		}

		rivers.push({
			spots: spots.reverse(),
			flows: way.map((i) => flows[i]).reverse(),
		});
	}

	return rivers;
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
