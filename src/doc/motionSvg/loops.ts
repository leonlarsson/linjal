import { PathTrack } from "./follow";

/**
 * A path is often many things at once: every stitch of a thread, every band of one color. A
 * keyframe of it says all of them, so what each does by itself costs all the others too. Here
 * they're followed one by one, to be written as paths of their own.
 */

/** Loops and lines of a path that are drawn as one, from the moment they come until they go. */
export interface ILoopTrack {
	path: PathTrack;
	/** At which moments of the whole animation it's there. */
	isThere: Uint8Array;
}

/** Where each loop (or open line) of a make begins: which letter, and which number. */
interface IStarts {
	letters: number[];
	numbers: number[];
}

const COUNTS: Record<string, number> = { M: 2, L: 2, C: 6, Z: 0, O: 3 };

const startsOf = (make: string): IStarts | null => {
	const starts: IStarts = { letters: [], numbers: [] };
	let at = 0;

	for (let i = 0; i < make.length; i++) {
		const letter = make[i];

		if (letter === "M" || letter === "O") {
			starts.letters.push(i);
			starts.numbers.push(at);
		}

		at += COUNTS[letter] ?? Number.NaN;
	}

	if (Number.isNaN(at) || starts.letters[0] !== 0) {
		return null;
	}

	starts.letters.push(make.length);
	starts.numbers.push(at);

	return starts;
};

/** The boxes round a row's loops, four numbers each: left, top, right, bottom. */
const boxesOf = (make: string, { letters, numbers }: IStarts, row: ArrayLike<number>) => {
	const count = letters.length - 1;
	const boxes = new Float64Array(count * 4);

	for (let nth = 0; nth < count; nth++) {
		let [left, top, right, bottom] = [
			Number.POSITIVE_INFINITY,
			Number.POSITIVE_INFINITY,
			Number.NEGATIVE_INFINITY,
			Number.NEGATIVE_INFINITY,
		];
		const isCircle = make[letters[nth]] === "O";
		const from = numbers[nth];
		const reach = isCircle ? row[from + 2] : 0;

		for (let i = from; i < (isCircle ? from + 2 : numbers[nth + 1]); i += 2) {
			left = Math.min(left, row[i] - reach);
			right = Math.max(right, row[i] + reach);
			top = Math.min(top, row[i + 1] - reach);
			bottom = Math.max(bottom, row[i + 1] + reach);
		}

		boxes.set([left, top, right, bottom], nth * 4);
	}

	return boxes;
};

/** How many of its own sizes a loop may go in a moment and still be known for itself. */
const MOST_GONE = 0.5;

/** How many before and after the one that's expected are tried before looking everywhere. */
const LOOK_ROUND = 4;

/**
 * How many moments a loop has to be there for, taken over all of them, to be worth following: a
 * path of its own says when it comes and goes, which takes as long as saying it that many times.
 */
const WORTH_FOLLOWING = 6;

/** How near two loops of a fill come before they're drawn as one, in px. */
const TOUCHING = 1;

/** Something that's found by where it is, among many. */
class Places {
	private readonly cells = new Map<string, number[]>();
	private readonly size: number;

	constructor(size: number) {
		this.size = size;
	}

	add(x: number, y: number, id: number) {
		const key = `${Math.floor(x / this.size)} ${Math.floor(y / this.size)}`;
		const cell = this.cells.get(key);

		if (cell) {
			cell.push(id);
		} else {
			this.cells.set(key, [id]);
		}
	}

	*near(x: number, y: number) {
		const [column, row] = [Math.floor(x / this.size), Math.floor(y / this.size)];

		for (let i = column - 1; i <= column + 1; i++) {
			for (let j = row - 1; j <= row + 1; j++) {
				yield* this.cells.get(`${i} ${j}`) ?? [];
			}
		}
	}
}

/** What's drawn as one: starts out as each by itself. */
class Bunches {
	private readonly parents: number[] = [];

	add() {
		this.parents.push(this.parents.length);

		return this.parents.length - 1;
	}

	get count() {
		return this.parents.length;
	}

	of(id: number): number {
		let at = id;

		while (this.parents[at] !== at) {
			this.parents[at] = this.parents[this.parents[at]];
			at = this.parents[at];
		}

		return at;
	}

	join(one: number, other: number) {
		const [a, b] = [this.of(one), this.of(other)];
		this.parents[Math.max(a, b)] = Math.min(a, b);
	}
}

/** How far apart two boxes are: the most any side of them is. */
const boxesApart = (one: Float64Array, i: number, other: Float64Array, j: number) => {
	let most = 0;

	for (let side = 0; side < 4; side++) {
		most = Math.max(most, Math.abs(one[i * 4 + side] - other[j * 4 + side]));
	}

	return most;
};

const sizeOfBox = (boxes: Float64Array, i: number) =>
	Math.hypot(boxes[i * 4 + 2] - boxes[i * 4], boxes[i * 4 + 3] - boxes[i * 4 + 1]);

/** Which of the loops of a moment is which of the moment before, or -1 for one that's new. */
const samesOf = (last: Float64Array, now: Float64Array) => {
	const [before, count] = [last.length / 4, now.length / 4];
	const sames = new Int32Array(count).fill(-1);
	const isTaken = new Uint8Array(before);
	const isSame = (i: number, j: number) =>
		i >= 0 &&
		i < before &&
		!isTaken[i] &&
		boxesApart(last, i, now, j) <=
			Math.min(sizeOfBox(last, i), sizeOfBox(now, j)) * MOST_GONE + 1e-6;
	const lost: number[] = [];
	let expected = 0;

	for (let j = 0; j < count; j++) {
		let found = -1;

		for (let away = 0; away <= LOOK_ROUND && found < 0; away++) {
			found = isSame(expected + away, j)
				? expected + away
				: isSame(expected - away, j)
					? expected - away
					: -1;
		}

		if (found < 0) {
			lost.push(j);
			continue;
		}

		sames[j] = found;
		isTaken[found] = 1;
		expected = found + 1;
	}

	if (lost.length > 0 && isTaken.includes(0)) {
		let size = 1;

		for (const j of lost) {
			size = Math.max(size, sizeOfBox(now, j) * MOST_GONE);
		}

		const places = new Places(size);
		isTaken.forEach((taken, i) => {
			if (!taken) {
				places.add(last[i * 4], last[i * 4 + 1], i);
			}
		});

		for (const j of lost) {
			let [found, least] = [-1, Number.POSITIVE_INFINITY];

			for (const i of places.near(now[j * 4], now[j * 4 + 1])) {
				const apart = boxesApart(last, i, now, j);

				if (apart < least && isSame(i, j)) {
					[found, least] = [i, apart];
				}
			}

			if (found >= 0) {
				sames[j] = found;
				isTaken[found] = 1;
			}
		}
	}

	return sames;
};

/** The slants two loops are looked at along, to see a gap between them: every 15 degrees. */
const SLANTS = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 12)
	.filter((_, i) => i % 6 !== 0)
	.map((angle) => [Math.cos(angle), Math.sin(angle)]);

/** A row's loops, by where each one's numbers are. */
interface ILoops {
	row: ArrayLike<number>;
	make: string;
	starts: IStarts;
}

/** Whether there's a gap between two loops along one of the slants. */
const hasGap = ({ row, make, starts: { letters, numbers } }: ILoops, i: number, j: number) =>
	SLANTS.some(([dx, dy]) => {
		const [one, other] = [i, j].map((loop) => {
			const isCircle = make[letters[loop]] === "O";
			const [from, end] = [numbers[loop], isCircle ? numbers[loop] + 2 : numbers[loop + 1]];
			let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

			for (let at = from; at < end; at += 2) {
				const along = row[at] * dx + row[at + 1] * dy;
				least = Math.min(least, along);
				most = Math.max(most, along);
			}

			const reach = isCircle ? row[from + 2] : 0;

			return [least - reach, most + reach];
		});

		return one[1] + TOUCHING < other[0] || other[1] + TOUCHING < one[0];
	});

/** Which way round a loop runs: more than nothing one way, less the other. */
const areaOf = ({ row, starts: { numbers } }: ILoops, loop: number) => {
	const [from, end] = [numbers[loop], numbers[loop + 1]];
	let area = 0;

	for (let at = from, last = end - 2; at < end; last = at, at += 2) {
		area += row[last] * row[at + 1] - row[at] * row[last + 1];
	}

	return area;
};

/** Whether two loops meet in a point they both have, as pieces of one thing do. */
const isShared = ({ row, starts: { numbers } }: ILoops, i: number, j: number) => {
	const keyAt = (at: number) => `${Math.round(row[at] * 50)} ${Math.round(row[at + 1] * 50)}`;
	const points = new Set<string>();

	for (let at = numbers[i]; at < numbers[i + 1]; at += 2) {
		points.add(keyAt(at));
	}

	for (let at = numbers[j]; at < numbers[j + 1]; at += 2) {
		if (points.has(keyAt(at))) {
			return true;
		}
	}

	return false;
};

/** More loops than this in a path and those that cross are kept together without a closer look. */
const MOST_CROSSED = 1000;

/** Loops of a fill that can't be drawn apart, found as they come to touch. */
class Touching {
	private readonly bunches: Bunches;
	/** Whether loops that cross fill what either of them does, as they do drawn apart. */
	private readonly fillsBoth: boolean;
	/** Pairs that have been looked at, and can cross. */
	private readonly crossing = new Set<number>();

	constructor(bunches: Bunches, fillsBoth: boolean) {
		this.bunches = bunches;
		this.fillsBoth = fillsBoth;
	}

	join(loops: ILoops, boxes: Float64Array, ids: Int32Array) {
		const { bunches } = this;
		const order = Array.from(ids, (_, i) => i).sort((i, j) => boxes[i * 4] - boxes[j * 4] || i - j);
		let open: number[] = [];

		for (const j of order) {
			const [left, top, , bottom] = boxes.subarray(j * 4, j * 4 + 4);
			open = open.filter((i) => boxes[i * 4 + 2] + TOUCHING >= left);

			for (const i of open) {
				if (
					boxes[i * 4 + 1] - TOUCHING <= bottom &&
					boxes[i * 4 + 3] + TOUCHING >= top &&
					bunches.of(ids[i]) !== bunches.of(ids[j]) &&
					!this.canCross(loops, i, j, ids) &&
					!hasGap(loops, i, j)
				) {
					bunches.join(ids[i], ids[j]);
				}
			}

			open.push(j);
		}
	}

	/** Whether two loops make no hole in one another and don't share a side that would show. */
	private canCross(loops: ILoops, i: number, j: number, ids: Int32Array) {
		if (!this.fillsBoth || ids.length > MOST_CROSSED || loops.make.includes("O")) {
			return false;
		}

		const pair = Math.min(ids[i], ids[j]) * 1_000_000 + Math.max(ids[i], ids[j]);
		const isRoundAlike = areaOf(loops, i) * areaOf(loops, j) > 0;

		if (isRoundAlike && !this.crossing.has(pair) && !isShared(loops, i, j)) {
			this.crossing.add(pair);
		}

		return isRoundAlike && this.crossing.has(pair);
	}
}

/**
 * How a path's loops can be drawn apart: always, as lines are; when they don't cross, by the
 * even-odd rule; or also when they do but run round the same way, by the nonzero rule.
 */
export type TApart = "always" | "uncrossed" | "alike";

/** Follows a path's loops, each from moment to moment. */
export class LoopFinder {
	private readonly track: PathTrack;
	private readonly moments: number;
	private readonly apart: TApart;

	constructor(track: PathTrack, moments: number, apart: TApart) {
		this.track = track;
		this.moments = moments;
		this.apart = apart;
	}

	/**
	 * The loops, a moment of work at a time: null when there's one thing only, or when they can't
	 * be told from one another as they go.
	 */
	*found(): Generator<undefined, ILoopTrack[] | null> {
		const { track, moments, apart } = this;
		const all = track.runs.map((run) => ({ ...run, starts: startsOf(run.make) }));

		if (
			all.some(({ starts }) => !starts) ||
			all.every(({ starts }) => starts?.letters.length === 2)
		) {
			return null;
		}

		const said = all.reduce(
			(sum, { starts, rows }) => sum + ((starts as IStarts).letters.length - 1) * rows.stored,
			0,
		);
		const bunches = new Bunches();
		const touching = new Touching(bunches, apart === "alike");
		const idsAt: Int32Array[] = [];
		let last = new Float64Array(0);
		let lastIds = new Int32Array(0);

		for (const { make, rows, starts } of all) {
			for (let i = 0; i < rows.stored; i++) {
				const boxes = boxesOf(make, starts as IStarts, rows.row(i));
				const ids = samesOf(last, boxes).map((same) => (same < 0 ? bunches.add() : lastIds[same]));

				if (bunches.count > said / WORTH_FOLLOWING) {
					return null;
				}

				if (apart !== "always") {
					touching.join({ row: rows.row(i), make, starts: starts as IStarts }, boxes, ids);
				}

				idsAt.push(ids);
				[last, lastIds] = [boxes, ids];
				yield;
			}
		}

		const tracks = new Map<number, ILoopTrack>();
		const trackOf = (bunch: number, at: number, until: number) => {
			let known = tracks.get(bunch);

			if (!known) {
				known = { path: new PathTrack(at), isThere: new Uint8Array(moments) };
				tracks.set(bunch, known);
			}

			known.isThere.fill(1, at, until);

			return known.path;
		};
		const sizes = new Map<number, number>();

		for (let id = 0; id < bunches.count; id++) {
			sizes.set(bunches.of(id), (sizes.get(bunches.of(id)) ?? 0) + 1);
		}

		let nth = 0;

		for (let runAt = 0; runAt < all.length; runAt++) {
			const { make, rows, starts, from } = all[runAt];
			const { letters, numbers } = starts as IStarts;
			const next = all[runAt + 1]?.from ?? moments;
			const makes = letters.slice(1).map((end, loop) => make.slice(letters[loop], end));

			for (let i = 0; i < rows.stored; i++) {
				const row = rows.row(i);
				const [at, until] = [from + i, i === rows.stored - 1 ? next : from + i + 1];
				const inside = new Map<number, number[]>();
				const ids = idsAt[nth++];

				for (let loop = 0; loop < ids.length; loop++) {
					const bunch = bunches.of(ids[loop]);

					if (sizes.get(bunch) === 1) {
						const size = numbers[loop + 1] - numbers[loop];
						trackOf(bunch, at, until).add(makes[loop], row, numbers[loop], size, at);
						continue;
					}

					const loops = inside.get(bunch);

					if (loops) {
						loops.push(loop);
					} else {
						inside.set(bunch, [loop]);
					}
				}

				for (const [bunch, loops] of inside) {
					const size = loops.reduce((sum, loop) => sum + numbers[loop + 1] - numbers[loop], 0);
					const joined = new Float64Array(size);
					let to = 0;

					for (const loop of loops) {
						for (let j = numbers[loop]; j < numbers[loop + 1]; j++) {
							joined[to++] = row[j];
						}
					}

					const whole = loops.map((loop) => makes[loop]).join("");
					trackOf(bunch, at, until).add(whole, joined, 0, size, at);
				}

				yield;
			}
		}

		if (tracks.size < 2) {
			return null;
		}

		for (const { path } of tracks.values()) {
			path.end(moments);
		}

		return [...tracks.values()];
	}
}
