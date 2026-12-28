import { clamp, mod, seededRandom, type TVec } from "#/lib/math";

/**
 * How the traces of a Circuit board run: over a grid of places, each taken once, so no two ever
 * touch. A trace goes straight, turns an eighth now and then, keeps to the trace beside it when
 * there is one, and ends where there's nowhere left to go.
 */

/** The steps a trace can take from a place, going round, and how far it may turn at once. */
export interface ILattice {
	steps: TVec[];
	/** Where a step of 1, 0 and of 0, 1 lead, in places. */
	across: TVec;
	down: TVec;
}

const EIGHTHS: TVec[] = [
	[1, 0],
	[1, 1],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[-1, -1],
	[0, -1],
	[1, -1],
];

export const LATTICES = {
	eighths: { steps: EIGHTHS, across: [1, 0], down: [0, 1] },
	square: { steps: EIGHTHS.filter((_, i) => i % 2 === 0), across: [1, 0], down: [0, 1] },
	hex: {
		steps: [
			[1, 0],
			[0, 1],
			[-1, 1],
			[-1, 0],
			[0, -1],
			[1, -1],
		],
		across: [1, 0],
		down: [0.5, Math.sqrt(3) / 2],
	},
} satisfies Record<string, ILattice>;

export type TLatticeName = keyof typeof LATTICES;

export interface IStart {
	/** The place, as its column and row. */
	column: number;
	row: number;
	/** Which step it sets off with. */
	heading: number;
	/** What it belongs to: a chip, a bundle. */
	owner: number;
}

export interface IRoute {
	/** The places it goes through, in the grid's own columns and rows. */
	places: TVec[];
	owner: number;
	/** A number of its own from 0 to 1, for what's dealt to it. */
	share: number;
	/** Whether it sets off from a chip's leg. */
	isFromChip: boolean;
}

export interface IRouteWants {
	lattice: ILattice;
	columns: number;
	rows: number;
	/** Whether a place can be used at all. */
	isFree: (column: number, row: number) => boolean;
	starts: IStart[];
	/** How much of what's left is filled with traces from nowhere, from 0 to 1. */
	fullness: number;
	/** The most places in a trace. */
	longest: number;
	/** How rarely a trace turns, and how closely it keeps to the one beside it, from 0 to 1. */
	straightness: number;
	togetherness: number;
	/** How often a trace runs back and forth on its way. */
	windings: number;
	/** Which way traces are drawn at a place, and how strongly; null for no way. */
	pullAt: ((column: number, row: number) => TVec) | null;
	seed: number;
}

export const routesOf = (wants: IRouteWants): { routes: IRoute[]; isTaken: Uint8Array } => {
	const { lattice, columns, rows, straightness, togetherness, windings, pullAt, seed } = wants;
	const { steps } = lattice;
	const ways = steps.length;
	const isTaken = new Uint8Array(columns * rows);
	const wayAt = new Int8Array(columns * rows).fill(-1);
	/** Which slants cross the square down and right of a place: 1 falling, 2 rising. */
	const slants = new Uint8Array(columns * rows);

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			isTaken[r * columns + c] = wants.isFree(c, r) ? 0 : 1;
		}
	}

	const isOpen = (c: number, r: number) =>
		c >= 0 && r >= 0 && c < columns && r < rows && isTaken[r * columns + c] === 0;
	const isEighths = ways === 8;
	const lengths = steps.map(([x, y]) =>
		Math.hypot(
			x * lattice.across[0] + y * lattice.down[0],
			x * lattice.across[1] + y * lattice.down[1],
		),
	);
	const headings = steps.map(
		([x, y], i): TVec => [
			(x * lattice.across[0] + y * lattice.down[0]) / lengths[i],
			(x * lattice.across[1] + y * lattice.down[1]) / lengths[i],
		],
	);
	/** The square a slanting step crosses, and which of its two slants it is; null for others. */
	const slantOf = (c: number, r: number, way: number) => {
		const [dx, dy] = steps[way];

		if (!isEighths || dx === 0 || dy === 0) {
			return null;
		}

		return {
			at: Math.min(r, r + dy) * columns + Math.min(c, c + dx),
			kind: dx === dy ? 1 : 2,
		};
	};
	const canGo = (c: number, r: number, way: number) => {
		const [dx, dy] = steps[way];

		if (!isOpen(c + dx, r + dy)) {
			return false;
		}

		const slant = slantOf(c, r, way);

		return !slant || (slants[slant.at] & (3 - slant.kind)) === 0;
	};
	const quarter = Math.round(ways / 4);

	const routes: IRoute[] = [];
	const grow = (start: IStart, index: number, isFromChip: boolean, least: number) => {
		const random = seededRandom(seed * 131 + index * 17 + 3);
		const share = random();

		if (!isOpen(start.column, start.row)) {
			return false;
		}

		let [c, r] = [start.column, start.row];
		let way = mod(start.heading, ways);
		const places: TVec[] = [[c, r]];
		const taken = [r * columns + c];
		const slanted: { at: number; kind: number }[] = [];
		isTaken[taken[0]] = 1;
		wayAt[taken[0]] = way;
		const longest = Math.max(Math.round(wants.longest * (0.35 + 1.3 * random() ** 2)), 2);
		let sinceTurn = 2;
		const isWinding = random() < windings;
		const [reach, tight] = [3 + Math.floor(random() * 5), 1 + Math.floor(random() * 2)];
		let wound = 0;
		const go = (next: number) => {
			const slant = slantOf(c, r, next);

			if (slant) {
				slants[slant.at] |= slant.kind;
				slanted.push(slant);
			}

			sinceTurn = next === way ? sinceTurn + 1 : 0;
			way = next;
			c += steps[way][0];
			r += steps[way][1];
			places.push([c, r]);
			const at = r * columns + c;
			taken.push(at);
			isTaken[at] = 1;
			wayAt[at] = way;
		};

		while (places.length < longest) {
			if (isWinding && places.length > 3 && quarter * 4 === ways) {
				// One bend of a winding: out to the side, along, and back.
				const side = wound % 2 === 0 ? 1 : -1;
				const ahead = way;
				const turned = mod(way + quarter * side, ways);
				let gone = 0;
				const straight = (to: number, count: number) => {
					for (let i = 0; i < count && places.length < longest && canGo(c, r, to); i++) {
						go(to);
						gone++;
					}
				};
				straight(turned, wound === 0 ? Math.ceil(reach / 2) : reach);
				straight(ahead, tight);
				wound++;

				if (gone < 2) {
					break;
				}

				continue;
			}

			const pull = pullAt?.(c, r) ?? null;
			let best = -1;
			let most = Number.NEGATIVE_INFINITY;

			// Two turns at once would be a hook, so there's a step between them.
			for (const by of sinceTurn > 0 ? [0, 1, -1] : [0]) {
				const next = mod(way + by, ways);

				if (!canGo(c, r, next)) {
					continue;
				}

				const [nc, nr] = [c + steps[next][0], r + steps[next][1]];
				let score = by === 0 ? 0.2 + straightness * 2.2 : random() * 1.6;

				if (!canGo(nc, nr, next)) {
					score -= 0.9;
				}

				for (const side of [quarter, -quarter]) {
					const [sx, sy] = steps[mod(next + side, ways)];
					const [bc, br] = [nc + sx, nr + sy];

					if (bc < 0 || br < 0 || bc >= columns || br >= rows) {
						continue;
					}

					const beside = wayAt[br * columns + bc];

					if (beside !== -1 && mod(beside - next, ways / 2) === 0) {
						score += togetherness * 1.6;
					}
				}

				if (pull) {
					score += (headings[next][0] * pull[0] + headings[next][1] * pull[1]) * 2.4;
				}

				if (score > most) {
					[best, most] = [next, score];
				}
			}

			if (best === -1) {
				// Nowhere on: round a corner if that's all there is, once.
				const other = [2, -2]
					.map((by) => mod(way + by, ways))
					.find((next) => isEighths && sinceTurn > 1 && canGo(c, r, next));

				if (other === undefined) {
					break;
				}

				best = other;
			}

			go(best);
		}

		if (places.length < least) {
			// Too short to be a trace: as if it was never there.
			for (const at of taken) {
				isTaken[at] = 0;
				wayAt[at] = -1;
			}

			for (const { at, kind } of slanted) {
				slants[at] &= 3 - kind;
			}

			return false;
		}

		routes.push({ places, owner: start.owner, share, isFromChip });

		return true;
	};

	wants.starts.forEach((start, i) => {
		grow(start, i, true, 2);
	});
	// The rest of the board, from places in a dealt order, each trace with a few beside it.
	const random = seededRandom(seed * 977 + 5);
	const order = Array.from({ length: columns * rows }, (_, i) => i);

	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}

	const free = order.reduce((sum, at) => sum + 1 - isTaken[at], 0);
	const wanted = Math.round(free * clamp(wants.fullness, 0, 1));
	let covered = 0;
	let owner = 1000;
	order.forEach((at, i) => {
		const heading = Math.floor(random() * ways);
		const beside = Math.floor(random() ** 1.5 * 9 * togetherness);

		if (covered >= wanted || isTaken[at] === 1) {
			return;
		}

		const [c, r] = [at % columns, Math.floor(at / columns)];
		const pull = pullAt?.(c, r);
		const way = pull
			? headings.reduce(
					(best, [x, y], k) =>
						x * pull[0] + y * pull[1] > headings[best][0] * pull[0] + headings[best][1] * pull[1]
							? k
							: best,
					0,
				)
			: heading;
		owner++;
		const [sx, sy] = steps[mod(way + quarter, ways)];

		for (let k = 0; k <= beside; k++) {
			const before = routes.length;
			const start = { column: c + sx * k, row: r + sy * k, heading: way, owner };

			if (!grow(start, 5000 + i * 11 + k, false, 4)) {
				break;
			}

			covered += routes[before].places.length;
		}
	});

	return { routes, isTaken };
};

/** Only the places where a route turns, and its ends. */
export const cornersOfRoute = (places: TVec[]) =>
	places.filter((at, i) => {
		const [before, after] = [places[i - 1], places[i + 1]];

		return (
			!before ||
			!after ||
			at[0] - before[0] !== after[0] - at[0] ||
			at[1] - before[1] !== after[1] - at[1]
		);
	});

/** Which step leads closest to a way. */
export const stepTowards = ({ steps, across, down }: ILattice, [x, y]: TVec) => {
	let [best, most] = [0, Number.NEGATIVE_INFINITY];
	steps.forEach(([a, b], i) => {
		const to: TVec = [a * across[0] + b * down[0], a * across[1] + b * down[1]];
		const alike = (to[0] * x + to[1] * y) / Math.hypot(...to);

		if (alike > most + 1e-9) {
			[best, most] = [i, alike];
		}
	});

	return best;
};

/** A line's corners rounded: each cut off by up to `reach`, and a curve put in as short pieces. */
export const roundedLine = (spots: TVec[], reach: number, pieces = 5): TVec[] =>
	reach <= 0
		? spots
		: spots.flatMap((at, i) => {
				const [before, after] = [spots[i - 1], spots[i + 1]];

				if (!before || !after) {
					return [at];
				}

				const cut = (to: TVec): TVec => {
					const far = Math.hypot(to[0] - at[0], to[1] - at[1]) || 1;
					const by = Math.min(reach, far / 2) / far;

					return [at[0] + (to[0] - at[0]) * by, at[1] + (to[1] - at[1]) * by];
				};
				const [from, to] = [cut(before), cut(after)];

				return Array.from({ length: pieces + 1 }, (_, k): TVec => {
					const t = k / pieces;
					const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];

					return [from[0] * a + at[0] * b + to[0] * c, from[1] * a + at[1] * b + to[1] * c];
				});
			});

/** The part of a line from one length along it to another; nothing where that's off its ends. */
export const partOfLine = (spots: TVec[], from: number, to: number): TVec[] => {
	const part: TVec[] = [];
	let gone = 0;

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const [start, end] = [Math.max(from - gone, 0), Math.min(to - gone, length)];

		if (end > start && length > 0) {
			const at = (far: number): TVec => [
				a[0] + ((b[0] - a[0]) * far) / length,
				a[1] + ((b[1] - a[1]) * far) / length,
			];

			if (part.length === 0) {
				part.push(at(start));
			}

			part.push(at(end));
		}

		gone += length;
	}

	return part;
};

export const lengthOfLine = (spots: TVec[]) =>
	spots.reduce(
		(sum, [x, y], i) => (i === 0 ? 0 : sum + Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1])),
		0,
	);
