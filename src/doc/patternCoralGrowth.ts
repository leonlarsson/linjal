import { clamp, type IBounds, lerp, seededRandom, type TVec } from "#/lib/math";

/**
 * How Coral grows: closed lines of points that keep away from each other, stay beside their
 * neighbors, and get new points between them. A line that gets longer than there's room for has to
 * fold. It's asked for by its age, so it can be drawn at any moment of its life.
 *
 * What's a hair off after one step is somewhere else after three hundred, so everything here is
 * made of sums, products and square roots, which every browser works out alike to the last bit.
 * No `Math.sin()`, no `Math.hypot()`: those differ. Where it starts is rounded for the same reason.
 */

export interface ICoralLoop {
	/** Where its points start out, going round. */
	spots: TVec[];
	/** What it's part of. */
	owner: number;
	/** Whether it's the edge of a hole in what it's part of. */
	isHole: boolean;
}

export interface ICoralStone {
	at: TVec;
	radius: number;
}

export interface ICoralWants {
	loops: ICoralLoop[];
	stones: ICoralStone[];
	/** How far lines keep apart, in px. */
	apart: number;
	/** The most points there can be. */
	most: number;
	/** Where lines stay. */
	walls: IBounds;
	/**
	 * How likely new points are at a place, next to anywhere else: by where it is, how far it
	 * sticks out of its line, and how far out in its coral it is, from 0 to 1.
	 */
	growthAt: (x: number, y: number, bend: number, out: number) => number;
	/** Where each coral started. */
	middles: TVec[];
	/** How close together folds are let, from 0 to 1. */
	crowding: number;
	/** How stiff lines are, from 0 to 1. */
	stiffness: number;
	/** How much more keeping apart goes along the page's sides than straight away. */
	boxiness: number;
	/** How far to the side points are pushed as they keep apart, either way. */
	twist: number;
	/** What carries every point along at a place, in shares of `apart` a step. */
	currentAt: ((x: number, y: number) => TVec) | null;
	/** How many times the one coral repeats itself on its way round, and round what. */
	symmetry: number;
	middle: TVec;
	seed: number;
}

/** Lines at one moment: where every point is, and where each line's points start. */
export interface ICoralStage {
	xs: Float64Array;
	ys: Float64Array;
	/** The first point of each line, and past the last. */
	starts: number[];
}

/** How many steps lie between the moments that are kept. */
const KEPT_EVERY = 8;

/** How hard points push each other away, in shares of how far they keep apart. */
const PUSH = 0.075;

/** How likely a point is to get another after it, each step. */
const GROWTH = 0.026;

/**
 * How crowded a place can be and still get new points: the points near it, each counted for as
 * much of the way to where they stop minding each other as they've come. Lines pressed closer
 * than they can push apart would end up lying over each other.
 */
const [ROOMY, TIGHT] = [2.5, 9.5];

/** How many steps go by after the last point has come, for everything to settle. */
const SETTLING = 50;

const stepOn = (stage: ICoralStage, step: number, share: number, wants: ICoralWants) => {
	const { apart, walls, stones, boxiness, twist, currentAt, stiffness, symmetry, middle } = wants;
	const { xs, ys, starts } = stage;
	const count = xs.length;
	const [minX, minY] = [walls.minX, walls.minY];
	const columns = Math.max(Math.floor((walls.maxX - minX) / apart) + 1, 1);
	const rows = Math.max(Math.floor((walls.maxY - minY) / apart) + 1, 1);
	// Every point in the square of the grid it's in, so only those close by are asked.
	const cellOf = new Int32Array(count);
	const from = new Int32Array(columns * rows + 1);

	for (let i = 0; i < count; i++) {
		const c = clamp(Math.floor((xs[i] - minX) / apart), 0, columns - 1);
		const r = clamp(Math.floor((ys[i] - minY) / apart), 0, rows - 1);
		cellOf[i] = r * columns + c;
		from[cellOf[i] + 1]++;
	}

	for (let i = 0; i < columns * rows; i++) {
		from[i + 1] += from[i];
	}

	// Side by side in memory as they lie on the page, and each pair of them asked once: what one
	// feels, the other feels the other way.
	const next = from.slice();
	const placeOf = new Int32Array(count);
	const [sx, sy] = [new Float64Array(count), new Float64Array(count)];

	for (let i = 0; i < count; i++) {
		const place = next[cellOf[i]]++;
		placeOf[i] = place;
		sx[place] = xs[i];
		sy[place] = ys[i];
	}

	const [px, py] = [new Float64Array(count), new Float64Array(count)];
	const crowds = new Float64Array(count);
	const reach = apart * apart;
	const isPlain = boxiness === 0 && twist === 0;
	const feel = (i: number, low: number, high: number) => {
		const [x, y] = [sx[i], sy[i]];
		let [fx, fy] = [0, 0];

		for (let j = low; j < high; j++) {
			const dx = x - sx[j];
			const dy = y - sy[j];
			const square = dx * dx + dy * dy;

			if (square >= reach) {
				continue;
			}

			const far = Math.sqrt(square) || 0.01;
			const force = (1 / far - 1 / apart) * PUSH * apart;
			crowds[i] += 1 - far / apart;
			crowds[j] += 1 - far / apart;
			let gx = dx * force;
			let gy = dy * force;

			if (!isPlain) {
				// Straight along the side it's most along already, then turned a little.
				const isAcross = dx * dx > dy * dy;
				gx += ((isAcross ? (dx > 0 ? far : -far) : 0) * force - gx) * boxiness;
				gy += ((isAcross ? 0 : dy > 0 ? far : -far) * force - gy) * boxiness;
				const turned = gx - gy * twist;
				gy += gx * twist;
				gx = turned;
			}

			fx += gx;
			fy += gy;
			px[j] -= gx;
			py[j] -= gy;
		}

		px[i] += fx;
		py[i] += fy;
	};

	for (let cell = 0; cell < columns * rows; cell++) {
		const c = cell % columns;
		const right = from[cell + (c < columns - 1 ? 2 : 1)];
		const under = cell + columns;
		const isLast = under >= columns * rows;
		const low = isLast ? 0 : from[under - (c > 0 ? 1 : 0)];
		const high = isLast ? 0 : from[under + (c < columns - 1 ? 2 : 1)];

		for (let i = from[cell]; i < from[cell + 1]; i++) {
			feel(i, i + 1, right);
			feel(i, low, high);
		}
	}

	const [nx, ny] = [new Float64Array(count), new Float64Array(count)];
	const bends = new Float64Array(count);
	const [soft, give] = [apart * 0.6, 0.3];
	const straightens = 0.28 + stiffness * 0.34;

	for (let loop = 0; loop < starts.length - 1; loop++) {
		const [first, past] = [starts[loop], starts[loop + 1]];

		for (let i = first; i < past; i++) {
			const [x, y] = [xs[i], ys[i]];
			let fx = px[placeOf[i]];
			let fy = py[placeOf[i]];
			const before = i === first ? past - 1 : i - 1;
			const after = i === past - 1 ? first : i + 1;
			const [ax, ay] = [xs[before], ys[before]];
			const [bx, by] = [xs[after], ys[after]];
			fx += ((ax + bx) / 2 - x) * straightens;
			fy += ((ay + by) / 2 - y) * straightens;
			// How far it sticks out of the line, next to how far its neighbors are from each other.
			const [lx, ly] = [bx - ax, by - ay];
			bends[i] = ((x - ax) * ly - (y - ay) * lx) / (lx * lx + ly * ly || 1);

			for (const { at, radius } of stones) {
				const [dx, dy] = [x - at[0], y - at[1]];
				const far = Math.sqrt(dx * dx + dy * dy) || 0.01;
				const deep = radius + apart * 0.4 - far;

				if (deep > 0) {
					fx += (dx / far) * Math.min(deep, apart * 0.5);
					fy += (dy / far) * Math.min(deep, apart * 0.5);
				}
			}

			// An edge gives a little, or a line pressed flat against it would be laid double.
			fx += Math.max(minX + soft - x, 0) * give - Math.max(x + soft - walls.maxX, 0) * give;
			fy += Math.max(minY + soft - y, 0) * give - Math.max(y + soft - walls.maxY, 0) * give;

			if (currentAt) {
				const [cx, cy] = currentAt(x, y);
				fx += cx * apart;
				fy += cy * apart;
			}

			// However hard it's pushed, a point never jumps over the line beside it.
			const push = Math.sqrt(fx * fx + fy * fy);
			const kept = push > apart * 0.22 ? (apart * 0.22) / push : 1;
			nx[i] = clamp(x + fx * kept * share, walls.minX, walls.maxX);
			ny[i] = clamp(y + fy * kept * share, walls.minY, walls.maxY);
		}
	}

	const isSame = symmetry > 1 && starts.every((start) => start % symmetry === 0);

	if (isSame) {
		// The first part of the way round is every part of it.
		for (let loop = 0; loop < starts.length - 1; loop++) {
			const long = (starts[loop + 1] - starts[loop]) / symmetry;

			for (let part = 1; part < symmetry; part++) {
				const [cos, sin] = turnOf(part / symmetry);

				for (let k = 0; k < long; k++) {
					const [dx, dy] = [nx[starts[loop] + k] - middle[0], ny[starts[loop] + k] - middle[1]];
					nx[starts[loop] + part * long + k] = middle[0] + dx * cos - dy * sin;
					ny[starts[loop] + part * long + k] = middle[1] + dx * sin + dy * cos;
				}
			}
		}
	}

	if (share < 1) {
		return { xs: nx, ys: ny, starts };
	}

	// New points, halfway between two that have come too far apart, or just because.
	const random = seededRandom(wants.seed * 7919 + step * 31 + 7);
	const longest = apart * 0.5;
	const full = lerp(ROOMY, TIGHT, wants.crowding);
	const [gx, gy]: [number[], number[]] = [[], []];
	const grown = [0];
	const room = wants.most - count;
	let added = 0;

	for (let loop = 0; loop < starts.length - 1; loop++) {
		const [first, past] = [starts[loop], starts[loop + 1]];
		const long = isSame ? (past - first) / symmetry : past - first;
		const [fromX, fromY] = wants.middles[wants.loops[loop].owner] ?? middle;
		let farthest = 1;

		for (let i = first; i < past; i++) {
			farthest = Math.max(
				farthest,
				(nx[i] - fromX) * (nx[i] - fromX) + (ny[i] - fromY) * (ny[i] - fromY),
			);
		}

		const splits = new Uint8Array(long);

		for (let k = 0; k < long; k++) {
			const i = first + k;
			const after = i === past - 1 ? first : i + 1;
			const [dx, dy] = [nx[after] - nx[i], ny[after] - ny[i]];
			const luck = random();
			const far = dx * dx + dy * dy;
			const isLong = far > longest * longest;
			const isDue =
				far > longest * longest * 0.09 &&
				crowds[placeOf[i]] < full &&
				luck <
					GROWTH *
						wants.growthAt(
							nx[i],
							ny[i],
							bends[i],
							((nx[i] - fromX) * (nx[i] - fromX) + (ny[i] - fromY) * (ny[i] - fromY)) / farthest,
						);

			if (added < room && (isLong || isDue)) {
				splits[k] = 1;
				added += isSame ? symmetry : 1;
			}
		}

		for (let i = first; i < past; i++) {
			gx.push(nx[i]);
			gy.push(ny[i]);

			if (splits[(i - first) % long] === 1) {
				const after = i === past - 1 ? first : i + 1;
				gx.push((nx[i] + nx[after]) / 2);
				gy.push((ny[i] + ny[after]) / 2);
			}
		}

		grown.push(gx.length);
	}

	return { xs: Float64Array.from(gx), ys: Float64Array.from(gy), starts: grown };
};

/** The cosine and sine of a share of a turn, rounded to what every browser agrees on. */
export const turnOf = (share: number): TVec => {
	const angle = share * 2 * Math.PI;

	return [Math.round(Math.cos(angle) * 1e9) / 1e9, Math.round(Math.sin(angle) * 1e9) / 1e9];
};

export interface ICoralLife {
	/** The lines at an age from 0, as they start out, to 1, as far as they'll grow. */
	at: (age: number) => ICoralStage;
}

export const coralLife = (wants: ICoralWants): ICoralLife => {
	const spots = wants.loops.map((loop) => loop.spots);
	const starts = [0];

	for (const loop of spots) {
		starts.push(starts[starts.length - 1] + loop.length);
	}

	const all = spots.flat();
	const near = (value: number) => Math.round(value * 1000) / 1000;
	const kept: ICoralStage[] = [
		{
			xs: Float64Array.from(all, ([x]) => near(x)),
			ys: Float64Array.from(all, ([, y]) => near(y)),
			starts,
		},
	];
	// How long it takes to have them all, at the pace new ones come.
	const doublings = Math.log2(Math.max(wants.most / Math.max(all.length, 1), 1));
	const steps = Math.round((doublings * 0.8) / GROWTH) + SETTLING;

	return {
		at: (age) => {
			const wanted = clamp(age, 0, 1) * steps;
			const whole = Math.floor(wanted);

			while (kept.length <= Math.floor(whole / KEPT_EVERY)) {
				let stage = kept[kept.length - 1];
				const first = (kept.length - 1) * KEPT_EVERY;

				for (let i = 0; i < KEPT_EVERY; i++) {
					stage = stepOn(stage, first + i, 1, wants);
				}

				kept.push(stage);
			}

			const start = Math.floor(whole / KEPT_EVERY);
			let stage = kept[start];

			for (let i = start * KEPT_EVERY; i < whole; i++) {
				stage = stepOn(stage, i, 1, wants);
			}

			return wanted > whole ? stepOn(stage, whole, wanted - whole, wants) : stage;
		},
	};
};

/** An outline with a point every `gap` px or so of its way round, as many as `by` goes into. */
export const spacedOut = (outline: TVec[], gap: number, by = 1): TVec[] => {
	const lengths = outline.map(([x, y], i) => {
		const [bx, y2] = outline[(i + 1) % outline.length];

		return Math.sqrt((bx - x) * (bx - x) + (y2 - y) * (y2 - y));
	});
	const whole = lengths.reduce((sum, length) => sum + length, 0);
	const count = Math.max(Math.round(whole / gap / by), Math.ceil(6 / by)) * by;
	const spots: TVec[] = [];
	let [side, gone] = [0, 0];

	for (let i = 0; i < count; i++) {
		const wanted = (i / count) * whole;

		while (side < outline.length - 1 && gone + lengths[side] <= wanted) {
			gone += lengths[side];
			side++;
		}

		const share = lengths[side] > 0 ? (wanted - gone) / lengths[side] : 0;
		const [a, b] = [outline[side], outline[(side + 1) % outline.length]];
		spots.push([lerp(a[0], b[0], share), lerp(a[1], b[1], share)]);
	}

	return spots;
};
