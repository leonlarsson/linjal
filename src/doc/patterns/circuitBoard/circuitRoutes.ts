import { clamp, mod, seededRandom, type TVec } from "#/lib/math";

import type { ILattice } from "../shared/lattice";

/** How the traces of a Circuit board run: over a grid of places, each taken once, so no two ever touch. */

export interface IStart {
	column: number;
	row: number;
	heading: number;
	owner: number;
}

export interface IRoute {
	places: TVec[];
	owner: number;
	/** A number of its own from 0 to 1, for what's dealt to it. */
	share: number;
	isFromChip: boolean;
}

export interface IRouteWants {
	lattice: ILattice;
	columns: number;
	rows: number;
	isFree: (column: number, row: number) => boolean;
	starts: IStart[];
	/** How much of what's left is filled with traces from nowhere, from 0 to 1. */
	fullness: number;
	longest: number;
	/** How rarely a trace turns, and how closely it keeps to the one beside it, from 0 to 1. */
	straightness: number;
	togetherness: number;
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
