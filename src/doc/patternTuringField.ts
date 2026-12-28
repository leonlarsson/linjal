import { clamp, type IBounds, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

/**
 * The field behind Turing: every place on a grid wants to be as the places close by and unlike
 * those further off, and is asked again and again until it settles. From noise that makes mazes,
 * spots and stripes, by how much ink there is and whether one direction counts for more. It's made
 * once for a pattern as it stands still: what moves is how it's read afterwards.
 */

/** Which way ridges run, and how strongly, at a place: `along` 0 is no way at all. */
export interface ICourse {
	angle: number;
	along: number;
}

export interface ITuringField {
	/** Its grid's size, and the px from one place on it to the next. */
	columns: number;
	rows: number;
	stepX: number;
	stepY: number;
	/** From about -1, between the ridges, to 1 along the middle of them. */
	values: Float64Array;
	/** The field anywhere, as it runs smoothly between the grid's places. */
	at: (x: number, y: number) => number;
}

interface IFieldWants {
	box: IBounds;
	/** From one ridge to the next, in px. */
	wave: number;
	seed: number;
	/** How long it has settled: from 0, the first blots, to 1. */
	age: number;
	/** How much ink at a place, from 0 to 1; how large ridges are there; which way they run. */
	inkAt: (at: TVec) => number;
	sizeAt: (at: TVec) => number;
	courseAt: ((at: TVec) => ICourse) | null;
	/** Ridges turn only by this much, in radians, from an angle; null when they turn as they like. */
	turns: { by: number; from: number } | null;
	/** What there is at first, from -1 to 1, beside the noise; null for noise alone. */
	startAt: ((at: TVec) => number) | null;
}

/** Places on the grid from one ridge to the next, and the most of them there can be. */
const PLACES = 7;
const MOST_PLACES = 70_000;
const ROUNDS = 34;
/** How soon ridges break up into spots as there's less ink, and join round holes as there's more. */
const SPOTTING = 4;

/** The least from one ridge to the next in a box, in px: finer ones would be too many places. */
export const finestWaveIn = ({ minX, minY, maxX, maxY }: IBounds) =>
	Math.sqrt(((maxX - minX) * (maxY - minY)) / MOST_PLACES) * 5;

/** Sums of rows, then of columns: the mean over any width round a place then costs two reads. */
const blurred = (
	from: Float64Array,
	to: Float64Array,
	spare: Float64Array,
	columns: number,
	rows: number,
	reach: Float64Array,
	grown: number,
) => {
	const sums = new Float64Array(Math.max(columns, rows) + 1);
	const alongLine = (
		source: Float64Array,
		target: Float64Array,
		start: number,
		step: number,
		length: number,
	) => {
		let sum = 0;

		for (let i = 0; i < length; i++) {
			sums[i] = sum;
			sum += source[start + i * step];
		}

		sums[length] = sum;
		/** The sum up to a place between two, the field going on past an end as it was there. */
		const upTo = (at: number) => {
			if (at <= 0) {
				// Turned back at the end, so ridges meet the picture's side square on.
				const back = -at;
				const low = Math.min(Math.floor(back), length - 1);

				return -(sums[low] + (sums[low + 1] - sums[low]) * (back - low));
			}

			if (at >= length) {
				const back = Math.max(2 * length - at, 0);
				const low = Math.min(Math.floor(back), length - 1);

				return 2 * sum - (sums[low] + (sums[low + 1] - sums[low]) * (back - low));
			}

			const low = Math.floor(at);

			return sums[low] + (sums[low + 1] - sums[low]) * (at - low);
		};

		for (let i = 0; i < length; i++) {
			const place = start + i * step;
			const half = Math.min(reach[place] * grown, length - 1);
			const from = i + 0.5 - half;
			const to = i + 0.5 + half;

			if (from > 0 && to < length) {
				// As `upTo()` has it, written out: nearly every place is here, dozens of times.
				const low = Math.floor(from);
				const high = Math.floor(to);
				target[place] =
					(sums[high] +
						(sums[high + 1] - sums[high]) * (to - high) -
						(sums[low] + (sums[low + 1] - sums[low]) * (from - low))) /
					(2 * half);
			} else {
				target[place] = (upTo(to) - upTo(from)) / (2 * half);
			}
		}
	};

	for (let r = 0; r < rows; r++) {
		alongLine(from, spare, r * columns, 1, columns);
	}

	for (let c = 0; c < columns; c++) {
		alongLine(spare, to, c, columns, rows);
	}
};

export const turingField = (wants: IFieldWants): ITuringField => {
	const { box, wave, seed, age, turns } = wants;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const step = Math.max(wave / PLACES, Math.sqrt((width * height) / MOST_PLACES));
	const columns = Math.max(Math.round(width / step), 4);
	const rows = Math.max(Math.round(height / step), 4);
	const [stepX, stepY] = [width / columns, height / rows];
	const count = columns * rows;
	const placeOf = (i: number): TVec => [
		box.minX + ((i % columns) + 0.5) * stepX,
		box.minY + (Math.floor(i / columns) + 0.5) * stepY,
	];

	const reach = new Float64Array(count);
	const wanted = new Float64Array(count);
	const now = new Float64Array(count);
	const random = seededRandom(seed);
	const [acrossX, acrossY] = [new Float64Array(count), new Float64Array(count)];
	let isLed = false;

	for (let i = 0; i < count; i++) {
		const at = placeOf(i);
		const size = clamp(wants.sizeAt(at), 0.25, 4) * wave;
		// Two means of a width make one soft one: a sixth of a ridge's way wide for what's close by.
		reach[i] = Math.max((size / step) * 0.187, 0.55);
		wanted[i] = (wants.inkAt(at) - 0.5) * SPOTTING;
		const noise = random() * 2 - 1;
		now[i] = wants.startAt ? clamp(wants.startAt(at) + noise * 0.12, -1, 1) : noise;

		if (wants.courseAt) {
			const { angle, along } = wants.courseAt(at);
			acrossX[i] = (Math.cos(angle) * along * size * 0.17) / stepX;
			acrossY[i] = (Math.sin(angle) * along * size * 0.17) / stepY;
			isLed ||= along > 0;
		}
	}

	const near = new Float64Array(count);
	const far = new Float64Array(count);
	const spare = new Float64Array(count);
	const half = new Float64Array(count);
	const led = new Float64Array(count);
	const read = (field: Float64Array, x: number, y: number) => {
		// Asked eight times a place in every round, so without a list or a call it could do without.
		const cx = x < 0 ? 0 : x > columns - 1.001 ? columns - 1.001 : x;
		const cy = y < 0 ? 0 : y > rows - 1.001 ? rows - 1.001 : y;
		const c = cx | 0;
		const r = cy | 0;
		const u = cx - c;
		const v = cy - r;
		const i = r * columns + c;

		return (
			(field[i] * (1 - u) + field[i + 1] * u) * (1 - v) +
			(field[i + columns] * (1 - u) + field[i + columns + 1] * u) * v
		);
	};
	/** What's close by, counting most what lies along a ridge's way. */
	const drawnAlong = (drawn: number) => {
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < columns; c++) {
				const i = r * columns + c;
				let sum = near[i];
				let weights = 1;

				for (let k = 1; k <= 4; k++) {
					const weight = 1 - k * 0.17;
					const dx = acrossX[i] * k;
					const dy = acrossY[i] * k;
					sum += weight * (read(near, c + dx, r + dy) + read(near, c - dx, r - dy));
					weights += 2 * weight;
				}

				led[i] = (sum / weights) * drawn + near[i] * (1 - drawn);
			}
		}

		near.set(led);
	};
	/** Turns each ridge's way to the nearest it may run: straight on, or round a set corner. */
	const keptToTurns = (by: number, from: number) => {
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < columns; c++) {
				const i = r * columns + c;
				const right = near[r * columns + Math.min(c + 1, columns - 1)];
				const left = near[r * columns + Math.max(c - 1, 0)];
				const under = near[Math.min(r + 1, rows - 1) * columns + c];
				const over = near[Math.max(r - 1, 0) * columns + c];
				const way = Math.atan2(under - over, right - left) + Math.PI / 2;
				const angle = from + Math.round((way - from) / by) * by;
				const long = reach[i] * 0.95;
				acrossX[i] = Math.cos(angle) * long;
				acrossY[i] = Math.sin(angle) * long;
			}
		}
	};
	const compared = (rounds: number, share: number) => {
		blurred(now, half, spare, columns, rows, reach, 1);
		blurred(half, near, spare, columns, rows, reach, 1);

		if (turns && rounds > 5) {
			keptToTurns(turns.by, turns.from);
			drawnAlong(turns.by < 1.2 ? 0.55 : 0.75);
		} else if (isLed) {
			drawnAlong(1);
		}

		blurred(now, half, spare, columns, rows, reach, 2);
		blurred(half, far, spare, columns, rows, reach, 2);

		for (let i = 0; i < count; i++) {
			const pull = 5.2 * (near[i] - far[i]) + wanted[i] * 0.55;
			const next = pull / Math.sqrt(1 + pull * pull);
			now[i] += (next - now[i]) * share;
		}
	};
	// The last round counts for a part, so getting older is smooth.
	const rounds = lerp(1.5, ROUNDS, clamp(age, 0, 1) ** 1.6);

	for (let k = 0; k < rounds; k++) {
		compared(k, Math.min(rounds - k, 1));
	}

	// Read as how far a place is from the middle of its ridge, as strong everywhere.
	blurred(now, half, spare, columns, rows, reach, 0.85);
	blurred(half, near, spare, columns, rows, reach, 0.85);
	blurred(now, half, spare, columns, rows, reach, 2.4);
	blurred(half, far, spare, columns, rows, reach, 2.4);
	const values = new Float64Array(count);

	for (let i = 0; i < count; i++) {
		values[i] = near[i] - far[i] * 0.55;
		led[i] = Math.abs(values[i]);
	}

	blurred(led, half, spare, columns, rows, reach, 5);
	blurred(half, near, spare, columns, rows, reach, 5);

	for (let i = 0; i < count; i++) {
		values[i] /= Math.max(near[i] * 1.571, 0.02);
	}

	const cubic = (a: number, b: number, c: number, d: number, t: number) =>
		b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
	const at = (x: number, y: number) => {
		const cx = clamp((x - box.minX) / stepX - 0.5, 0, columns - 1);
		const cy = clamp((y - box.minY) / stepY - 0.5, 0, rows - 1);
		const [c, r] = [Math.min(Math.floor(cx), columns - 2), Math.min(Math.floor(cy), rows - 2)];
		const [c0, c3] = [Math.max(c - 1, 0), Math.min(c + 2, columns - 1)];
		const line = (row: number) => {
			const k = clamp(row, 0, rows - 1) * columns;

			return cubic(values[k + c0], values[k + c], values[k + c + 1], values[k + c3], cx - c);
		};

		return cubic(line(r - 1), line(r), line(r + 1), line(r + 2), cy - r);
	};

	return { columns, rows, stepX, stepY, values, at };
};

/**
 * The height a ridge is cut at for so much ink: none at all with none, everything with all of it.
 * In between, spots and holes stay as large as they grew for longer than stripes would.
 */
export const levelFor = (ink: number) => {
	if (ink < 0.02 || ink > 0.98) {
		return ink < 0.5 ? 2 : -2;
	}

	const from = ink - 0.5;

	return Math.cos(Math.PI * (0.5 + from * (0.55 + 1.6 * from * from)));
};

/** How deep in the ink a place is, from 0 at its side to 1, for its height; below 0 on bare ground. */
export const depthIn = (height: number, ink: number) => {
	const level = levelFor(ink);

	return (height - level) / Math.max(1 - level, 0.05);
};

/** How far round, in turns, a place is of another. */
const roundOf = ([x, y]: TVec, [cx, cy]: TVec) => Math.atan2(y - cy, x - cx);

/**
 * The way ridges run on a fingertip: each core turns them once round by half, each delta back.
 * With as many of one as of the other they run straight on far away.
 */
export const printWayAt = (at: TVec, cores: TVec[], deltas: TVec[], angle: number) =>
	angle +
	0.5 *
		(cores.reduce((sum, one) => sum + roundOf(at, one), 0) -
			deltas.reduce((sum, one) => sum + roundOf(at, one), 0));

/** The way round the nearest of some places. */
export const ringWayAt = (at: TVec, middles: TVec[]) => {
	let nearest = middles[0];
	let least = Number.POSITIVE_INFINITY;

	for (const one of middles) {
		const far = (at[0] - one[0]) ** 2 + (at[1] - one[1]) ** 2;

		if (far < least) {
			[nearest, least] = [one, far];
		}
	}

	return roundOf(at, nearest) + TAU / 4;
};
