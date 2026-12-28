import type { PathTrack } from "./follow";

/**
 * Dots that stay where they are and come and go: a dither's, which are each one color for a
 * while. As one path every change of any of them says them all again. Here they're put in
 * bunches that come and go together, each said once.
 */

/** Dots that are there over the same moments. */
export interface IMarkBunch {
	/** Where they are, two numbers each. */
	places: number[];
	/** The moments they come and go at, in turn. */
	turns: number[];
}

/** One dot, and when it comes and goes. */
interface IMark {
	x: number;
	y: number;
	turns: number[];
}

/** About how many characters a dot takes, and a path of its own round some. */
const MARK_LENGTH = 8;
const BUNCH_LENGTH = 170;

/** Dots there for fewer moments than this, taken over all, are moving rather than staying. */
const LEAST_STAY = 3;

/** Squares this near each other are edge to edge, in px. */
const GAP = 0.3;

/** Whole coordinates and two decimals in one number, to look a place up by. */
const keyOf = (x: number, y: number) =>
	Math.round((x + 10_000) * 100) * 100_000_000 + Math.round((y + 10_000) * 100);

/**
 * A stretch of moments as the few that it's made of, each a power of two long and starting at a
 * multiple of its length, so that other stretches are made of the same ones.
 */
export const piecesOfStretch = (from: number, until: number) => {
	const pieces: [from: number, until: number][] = [];

	for (let at = from; at < until; ) {
		let length = at === 0 ? 2 ** Math.floor(Math.log2(until)) : at & -at;

		while (at + length > until) {
			length /= 2;
		}

		pieces.push([at, at + length]);
		at += length;
	}

	return pieces;
};

const lengthOf = (bunches: IMarkBunch[]) =>
	bunches.reduce((sum, { places }) => sum + BUNCH_LENGTH + (places.length / 2) * MARK_LENGTH, 0);

/**
 * Bunches of a few dots each, by the thousand, are heavy to play and mostly say when they're
 * there. Their dots go in bunches that others share instead, one after another: a dot is said
 * a few times over, but there are never more than two such bunches for each moment.
 */
const sharedOut = (bunches: IMarkBunch[]) => {
	const kept: IMarkBunch[] = [];
	const shared = new Map<string, IMarkBunch>();

	for (const bunch of bunches) {
		const { places, turns } = bunch;
		const pieces: [from: number, until: number][] = [];

		for (let i = 0; i < turns.length; i += 2) {
			pieces.push(...piecesOfStretch(turns[i], turns[i + 1]));
		}

		if ((pieces.length - 1) * (places.length / 2) * MARK_LENGTH > BUNCH_LENGTH) {
			kept.push(bunch);
			continue;
		}

		for (const piece of pieces) {
			const key = piece.join(" ");
			const known = shared.get(key);

			if (known) {
				for (const value of places) {
					known.places.push(value);
				}
			} else {
				shared.set(key, { places: [...places], turns: piece });
			}
		}
	}

	const all = [...kept, ...shared.values()];

	return lengthOf(all) < lengthOf(bunches) ? all : bunches;
};

/**
 * A path of marks as bunches that come and go; null when they move, or when it's one bunch. The
 * marks keep the order they're drawn in within a bunch.
 */
export const markBunchesOf = (track: PathTrack, moments: number): IMarkBunch[] | null => {
	const marks = new Map<number, IMark>();
	let said = 0;
	let stays = 0;
	track.runs.forEach(({ rows, from }, runAt) => {
		const next = track.runs[runAt + 1]?.from ?? moments;

		for (let i = 0; i < rows.stored; i++) {
			const row = rows.row(i);
			const [at, until] = [from + i, i === rows.stored - 1 ? next : from + i + 1];

			for (let j = 1; j < row.length; j += 2) {
				const key = keyOf(row[j], row[j + 1]);
				let mark = marks.get(key);

				if (!mark) {
					mark = { x: row[j], y: row[j + 1], turns: [] };
					marks.set(key, mark);
				}

				const { turns } = mark;
				const last = turns[turns.length - 1];

				if (last === at) {
					turns[turns.length - 1] = until;
				} else if (last !== until) {
					turns.push(at, until);
					stays++;
				}

				said++;
			}
		}
	});

	if (stays * LEAST_STAY > said) {
		return null;
	}

	const bunches = new Map<string, IMarkBunch>();
	const put = (turns: number[], alike: IMark[]) => {
		const key = turns.join(" ");
		let bunch = bunches.get(key);

		if (!bunch) {
			bunch = { places: [], turns };
			bunches.set(key, bunch);
		}

		for (const { x, y } of alike) {
			bunch.places.push(x, y);
		}
	};
	const alike = new Map<string, IMark[]>();

	for (const mark of marks.values()) {
		const key = mark.turns.join(" ");
		const known = alike.get(key);

		if (known) {
			known.push(mark);
		} else {
			alike.set(key, [mark]);
		}
	}

	for (const same of alike.values()) {
		const [{ turns }] = same;
		const count = turns.length / 2;

		// Said once with all its comings and goings, or once for each with whatever shares that.
		if ((count - 1) * same.length * MARK_LENGTH > BUNCH_LENGTH) {
			put(turns, same);
			continue;
		}

		for (let i = 0; i < turns.length; i += 2) {
			put(turns.slice(i, i + 2), same);
		}
	}

	return bunches.size > 1 ? sharedOut([...bunches.values()]) : null;
};

/** Whether marks are squares that lie edge to edge, as many of a dither's do. */
export const areTiles = (track: PathTrack) =>
	track.runs.some(({ make, rows }) => {
		const row = rows.row(0);

		for (let i = 1; make === "Dsquare" && i + 3 < row.length; i += 2) {
			if (row[i + 1] === row[i + 3] && Math.abs(row[i + 2] - row[i]) < row[0] + GAP) {
				return true;
			}
		}

		return false;
	});
